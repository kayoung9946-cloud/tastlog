import React, { useEffect, useState, useMemo } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  Utensils, Coffee, Cake, Star, MapPin, Lock, Globe,
  Plus, CheckCircle, Trash2, RotateCcw, LogOut, LogIn, UserPlus
} from 'lucide-react';
import { FirebaseManager } from './core/FirebaseManager';
import { FirestorePlaceRepository } from './repositories/PlaceRepository';
import { ValidatedPlaceRepository } from './decorators/ValidatedPlaceRepository';
import { PlaceBuilder } from './models/PlaceBuilder';
import { PlaceStateFactory } from './states/PlaceState';
import {
  type ISortStrategy,
  LatestSortStrategy,
  HighestRatingSortStrategy,
  RevisitPrioritySortStrategy,
  PlaceStatsCalculator,
} from './strategies/PlaceStrategy';
import {
  CommandManager,
  AddPlaceCommand,
  MarkVisitedCommand,
  DeletePlaceCommand,
} from './commands/PlaceCommands';
import type { Place, PlaceCategory, PlaceStatus } from './types/place';
import './App.css';

// [패턴 1: Singleton] + [패턴 3: Repository] + [패턴 7: Decorator] 조립
const baseRepo = new FirestorePlaceRepository();
const placeRepo = new ValidatedPlaceRepository(baseRepo);
const commandManager = new CommandManager();

export function App() {
  const auth = FirebaseManager.getInstance().auth;

  // 인증 상태
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // 데이터 및 UI 상태
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [canUndo, setCanUndo] = useState(false);

  // 필터 및 [패턴 6: Strategy] 정렬 상태
  const [tabFilter, setTabFilter] = useState<'ALL' | 'MINE' | 'WISH' | 'VISITED'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | PlaceCategory>('ALL');
  const [sortStrategy, setSortStrategy] = useState<ISortStrategy>(() => new LatestSortStrategy());

  // 새 장소 등록 폼 상태
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PlaceCategory>('RESTAURANT');
  const [status, setStatus] = useState<PlaceStatus>('WISH');
  const [rating, setRating] = useState<number>(4.5);
  const [signatureMenu, setSignatureMenu] = useState('');
  const [review, setReview] = useState('');
  const [willRevisit, setWillRevisit] = useState(true);
  const [isPublic, setIsPublic] = useState(true);

  // 방문 전 -> 방문 완료 전환 모달 상태
  const [visitingTarget, setVisitingTarget] = useState<Place | null>(null);
  const [visitRating, setVisitRating] = useState<number>(4.5);
  const [visitMenu, setVisitMenu] = useState('');
  const [visitReview, setVisitReview] = useState('');
  const [visitRevisit, setVisitRevisit] = useState(true);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // 로그인 상태 감지
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsub();
  }, [auth]);

  // [패턴 4: Observer] 실시간 Firestore 데이터 구독
  useEffect(() => {
    setLoading(true);
    const unsub = placeRepo.subscribe((data, err) => {
      if (err) {
        setErrorMsg(`데이터 조회 오류 (권한 확인 필요): ${err.message}`);
      } else {
        setPlaces(data);
        setErrorMsg('');
      }
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  // 로그인 / 회원가입 처리
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (authMode === 'LOGIN') {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('로그인되었습니다.');
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
        showToast('회원가입 및 로그인되었습니다.');
      }
      setEmail('');
      setPassword('');
    } catch (err: any) {
      setAuthError(err.message || '인증에 실패했습니다.');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    showToast('로그아웃되었습니다.');
  };

  // [패턴 2: Builder] + [패턴 8: Command] 새 맛집 등록
  const handleAddPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMsg('로그인 후 등록할 수 있습니다.');
      return;
    }
    setErrorMsg('');
    try {
      const builder = new PlaceBuilder()
        .setOwner(user.uid, user.email?.split('@')[0] || '미식가')
        .setBasicInfo(name, category)
        .setStatus(status)
        .setPublic(isPublic);

      if (status === 'VISITED') {
        builder.setVisitDetails(rating, signatureMenu, review, willRevisit);
      }

      const newPlace = builder.build();
      const cmd = new AddPlaceCommand(placeRepo, newPlace);
      await commandManager.executeCommand(cmd);
      setCanUndo(commandManager.canUndo());

      // 폼 초기화
      setName('');
      setSignatureMenu('');
      setReview('');
      showToast(`'${newPlace.name}' 등록 완료!`);
    } catch (err: any) {
      setErrorMsg(err.message || '등록 중 오류가 발생했습니다.');
    }
  };

  // [패턴 5: State] + [패턴 8: Command] 방문 전 -> 방문 완료 전환
  const handleCompleteVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitingTarget) return;
    setErrorMsg('');
    try {
      const cmd = new MarkVisitedCommand(placeRepo, visitingTarget, {
        rating: visitRating,
        signatureMenu: visitMenu,
        review: visitReview,
        willRevisit: visitRevisit,
      });
      await commandManager.executeCommand(cmd);
      setCanUndo(commandManager.canUndo());
      showToast(`'${visitingTarget.name}' 방문 완료 처리되었습니다.`);
      setVisitingTarget(null);
    } catch (err: any) {
      setErrorMsg(err.message || '상태 변경 중 오류가 발생했습니다.');
    }
  };

  // [패턴 8: Command] 삭제 및 실행 취소(Undo)
  const handleDelete = async (place: Place) => {
    setErrorMsg('');
    try {
      const cmd = new DeletePlaceCommand(placeRepo, place);
      await commandManager.executeCommand(cmd);
      setCanUndo(commandManager.canUndo());
      showToast(`'${place.name}' 삭제됨 (실행 취소 가능)`);
    } catch (err: any) {
      setErrorMsg(err.message || '삭제 권한이 없거나 오류가 발생했습니다.');
    }
  };

  const handleUndo = async () => {
    try {
      const undoneDesc = await commandManager.undoLast();
      setCanUndo(commandManager.canUndo());
      if (undoneDesc) showToast(`실행 취소됨: ${undoneDesc}`);
    } catch (err: any) {
      setErrorMsg(err.message || '실행 취소 실패');
    }
  };

  // 필터링 및 [패턴 6: Strategy] 정렬 적용
  const filteredAndSortedPlaces = useMemo(() => {
    const filtered = places.filter((p) => {
      if (tabFilter === 'MINE' && p.ownerId !== user?.uid) return false;
      if (tabFilter === 'WISH' && p.status !== 'WISH') return false;
      if (tabFilter === 'VISITED' && p.status !== 'VISITED') return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      return true;
    });
    return sortStrategy.sort(filtered);
  }, [places, tabFilter, categoryFilter, sortStrategy, user]);

  // [패턴 6: Strategy] 내 데이터 기준 통계 산출
  const myPlaces = useMemo(
    () => (user ? places.filter((p) => p.ownerId === user.uid) : []),
    [places, user]
  );
  const stats = useMemo(() => PlaceStatsCalculator.calculate(myPlaces), [myPlaces]);

  const currentFormState = PlaceStateFactory.getState(status);

  return (
    <div className="app-container">
      {/* 상단 헤더 */}
      <header className="header">
        <div className="logo">
          <Utensils size={24} />
          <h1>TasteLog</h1>
          <span className="badge">나만의 맛집·카페 큐레이션</span>
        </div>

        <div className="header-actions">
          {canUndo && (
            <button className="btn btn-outline" onClick={handleUndo} title="최근 작업 되돌리기">
              <RotateCcw size={16} /> 실행 취소 (Undo)
            </button>
          )}
          {user ? (
            <div className="user-info">
              <span>{user.email}</span>
              <button className="btn btn-secondary" onClick={handleLogout}>
                <LogOut size={16} /> 로그아웃
              </button>
            </div>
          ) : (
            <span className="guest-badge">비로그인 (공개 맛집만 열람 가능)</span>
          )}
        </div>
      </header>

      {toastMsg && <div className="toast">{toastMsg}</div>}
      {errorMsg && <div className="error-banner">⚠️ {errorMsg}</div>}

      <main className="main-grid">
        {/* 좌측 패널: 로그인 또는 등록 폼 + 내 통계 */}
        <aside className="sidebar">
          {!user ? (
            <div className="card">
              <h2>{authMode === 'LOGIN' ? '로그인' : '회원가입'}</h2>
              <form onSubmit={handleAuth} className="form-stack">
                <input
                  type="email"
                  placeholder="이메일 (예: user1@test.com)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <input
                  type="password"
                  placeholder="비밀번호 (6자 이상)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {authError && <p className="field-error">{authError}</p>}
                <button type="submit" className="btn btn-primary">
                  {authMode === 'LOGIN' ? <><LogIn size={16} /> 로그인</> : <><UserPlus size={16} /> 가입하기</>}
                </button>
              </form>
              <button
                className="link-btn"
                onClick={() => setAuthMode(authMode === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
              >
                {authMode === 'LOGIN' ? '계정이 없으신가요? 회원가입' : '이미 계정이 있으신가요? 로그인'}
              </button>
            </div>
          ) : (
            <>
              {/* 내 미식 통계 카드 */}
              <div className="card stats-card">
                <h3>📊 내 미식 달성 현황</h3>
                <div className="stats-grid">
                  <div>
                    <span className="stat-val">{stats.totalCount}곳</span>
                    <span className="stat-label">전체 등록</span>
                  </div>
                  <div>
                    <span className="stat-val">{stats.visitRate}%</span>
                    <span className="stat-label">방문 완료율</span>
                  </div>
                  <div>
                    <span className="stat-val">★ {stats.averageRating}</span>
                    <span className="stat-label">평균 평점</span>
                  </div>
                  <div>
                    <span className="stat-val">{stats.revisitRate}%</span>
                    <span className="stat-label">재방문 의사</span>
                  </div>
                </div>
              </div>

              {/* 새 장소 등록 폼 */}
              <div className="card">
                <h3>➕ 새 맛집·카페 등록</h3>
                <form onSubmit={handleAddPlace} className="form-stack">
                  <input
                    type="text"
                    placeholder="가게 이름 (필수)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <div className="row">
                    <select value={category} onChange={(e) => setCategory(e.target.value as PlaceCategory)}>
                      <option value="RESTAURANT">식당</option>
                      <option value="CAFE">카페</option>
                      <option value="DESSERT">디저트</option>
                    </select>
                    <select value={status} onChange={(e) => setStatus(e.target.value as PlaceStatus)}>
                      <option value="WISH">방문 전 (위시)</option>
                      <option value="VISITED">방문 완료</option>
                    </select>
                  </div>

                  {/* State 패턴 기반 조건부 입력 활성화 */}
                  {currentFormState.canRate() ? (
                    <>
                      <div className="row">
                        <label>평점 (0.5 단위):</label>
                        <input
                          type="number"
                          step="0.5"
                          min="1.0"
                          max="5.0"
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="대표 메뉴 (예: 트러플 파스타)"
                        value={signatureMenu}
                        onChange={(e) => setSignatureMenu(e.target.value)}
                      />
                      <textarea
                        placeholder="한줄평을 남겨주세요"
                        value={review}
                        onChange={(e) => setReview(e.target.value)}
                        rows={2}
                      />
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={willRevisit}
                          onChange={(e) => setWillRevisit(e.target.checked)}
                        />
                        재방문 의사 있음
                      </label>
                    </>
                  ) : (
                    <p className="hint-text">💡 '방문 전' 상태에서는 평점과 후기를 입력할 수 없습니다.</p>
                  )}

                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                    />
                    전체 공개 (체크 해제 시 나만 보기)
                  </label>

                  <button type="submit" className="btn btn-primary">
                    <Plus size={16} /> 등록하기
                  </button>
                </form>
              </div>
            </>
          )}
        </aside>

        {/* 우측 메인 리스트 */}
        <section className="content">
          {/* 필터 & 정렬 바 */}
          <div className="toolbar">
            <div className="tabs">
              <button className={tabFilter === 'ALL' ? 'active' : ''} onClick={() => setTabFilter('ALL')}>전체</button>
              {user && (
                <button className={tabFilter === 'MINE' ? 'active' : ''} onClick={() => setTabFilter('MINE')}>내 기록만</button>
              )}
              <button className={tabFilter === 'WISH' ? 'active' : ''} onClick={() => setTabFilter('WISH')}>방문 전</button>
              <button className={tabFilter === 'VISITED' ? 'active' : ''} onClick={() => setTabFilter('VISITED')}>방문 완료</button>
            </div>

            <div className="filters">
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as any)}>
                <option value="ALL">모든 카테고리</option>
                <option value="RESTAURANT">식당</option>
                <option value="CAFE">카페</option>
                <option value="DESSERT">디저트</option>
              </select>

              <select
                value={sortStrategy.name}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '최신 등록순') setSortStrategy(new LatestSortStrategy());
                  else if (val === '평점 높은순') setSortStrategy(new HighestRatingSortStrategy());
                  else setSortStrategy(new RevisitPrioritySortStrategy());
                }}
              >
                <option value="최신 등록순">최신 등록순</option>
                <option value="평점 높은순">평점 높은순</option>
                <option value="재방문 의사 우선">재방문 의사 우선</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">데이터를 불러오는 중입니다...</div>
          ) : filteredAndSortedPlaces.length === 0 ? (
            <div className="empty-state">조건에 맞는 맛집·카페 기록이 없습니다.</div>
          ) : (
            <div className="place-grid">
              {filteredAndSortedPlaces.map((place) => {
                const isOwner = user?.uid === place.ownerId;
                return (
                  <div key={place.id} className={`place-card ${place.status.toLowerCase()}`}>
                    <div className="card-top">
                      <span className="cat-tag">
                        {place.category === 'RESTAURANT' && <><Utensils size={13} /> 식당</>}
                        {place.category === 'CAFE' && <><Coffee size={13} /> 카페</>}
                        {place.category === 'DESSERT' && <><Cake size={13} /> 디저트</>}
                      </span>
                      <div className="card-badges">
                        {place.isPublic ? (
                          <span title="전체 공개"><Globe size={14} /></span>
                        ) : (
                          <span title="비공개 (나만 보기)"><Lock size={14} /></span>
                        )}
                        <span className={`status-pill ${place.status.toLowerCase()}`}>
                          {place.status === 'VISITED' ? '방문 완료' : '방문 전'}
                        </span>
                      </div>
                    </div>

                    <h3>{place.name}</h3>
                    <p className="author">by {place.ownerName}</p>

                    {place.status === 'VISITED' ? (
                      <div className="visit-info">
                        <div className="rating-row">
                          <Star size={16} fill="#f59e0b" color="#f59e0b" />
                          <strong>{place.rating?.toFixed(1)}</strong>
                          {place.willRevisit && <span className="revisit-badge">재방문 의사 👍</span>}
                        </div>
                        {place.signatureMenu && (
                          <p className="menu-text"><MapPin size={13} /> 대표메뉴: {place.signatureMenu}</p>
                        )}
                        {place.review && <p className="review-text">"{place.review}"</p>}
                      </div>
                    ) : (
                      <p className="wish-text">아직 방문 전인 위시리스트 장소입니다.</p>
                    )}

                    {/* 본인 소유 데이터일 때만 액션 버튼 노출 (Security Rules와 이중 보호) */}
                    {isOwner && (
                      <div className="card-actions">
                        {place.status === 'WISH' && (
                          <button
                            className="btn btn-sm btn-success"
                            onClick={() => {
                              setVisitingTarget(place);
                              setVisitRating(4.5);
                              setVisitMenu('');
                              setVisitReview('');
                              setVisitRevisit(true);
                            }}
                          >
                            <CheckCircle size={14} /> 방문 완료 전환
                          </button>
                        )}
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(place)}>
                          <Trash2 size={14} /> 삭제
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* 방문 완료 전환 모달 */}
      {visitingTarget && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>🎉 '{visitingTarget.name}' 방문 완료 기록</h3>
            <form onSubmit={handleCompleteVisit} className="form-stack">
              <div className="row">
                <label>평점 (1.0 ~ 5.0, 0.5 단위):</label>
                <input
                  type="number"
                  step="0.5"
                  min="1.0"
                  max="5.0"
                  value={visitRating}
                  onChange={(e) => setVisitRating(Number(e.target.value))}
                  required
                />
              </div>
              <input
                type="text"
                placeholder="대표 메뉴"
                value={visitMenu}
                onChange={(e) => setVisitMenu(e.target.value)}
              />
              <textarea
                placeholder="방문 후기 한줄평"
                value={visitReview}
                onChange={(e) => setVisitReview(e.target.value)}
                rows={3}
              />
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={visitRevisit}
                  onChange={(e) => setVisitRevisit(e.target.checked)}
                />
                다음에 또 방문하고 싶어요 (재방문 의사)
              </label>
              <div className="row">
                <button type="submit" className="btn btn-primary">저장하기</button>
                <button type="button" className="btn btn-secondary" onClick={() => setVisitingTarget(null)}>
                  취소
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
