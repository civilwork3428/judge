
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';

// --- 資料定義 ---

const CATEGORIES = {
  COLOR: 'COLOR',
  SYMBOLS: 'SYMBOLS',
  BIOLOGY: 'BIOLOGY',
  TOOLS: 'TOOLS'
};

const ERROR_LINES = [
  "哎呀！手滑了嗎？",
  "哈哈，差一點點！",
  "喔喔！眼睛要抽筋啦",
  "沒關係，大腦正在熱身",
  "這題是來騙你的",
  "哎呀呀，看錯啦",
  "加油，專注專注"
];

const ERROR_EMOJIS = ['😜', '🤪', '🧐', '😱', '🤡', '👻', '🙈'];

const COLOR_POOLS = {
  EASY: [
    { value: '#FF0000', name: '紅' }, { value: '#FFFF00', name: '黃' }, 
    { value: '#0000FF', name: '藍' }, { value: '#008000', name: '綠' },
    { value: '#000000', name: '黑' }, { value: '#FFFFFF', name: '白' }
  ],
  HARD: [
    { value: '#FFB6C1', name: '粉紅' }, { value: '#FFA500', name: '橘' },
    { value: '#90EE90', name: '粉綠' }, { value: '#ADD8E6', name: '粉藍' },
    { value: '#FFBF00', name: '琥珀色' },
    { isMixed: true, colors: ['#FF0000', '#FFFF00'], name: '紅黃混色' }
  ],
  LIMIT: [
    { value: '#E3A018', name: '深琥珀' }, { value: '#FF8C00', name: '深橘' },
    { value: '#FFD700', name: '金黃' }, { value: '#F0E68C', name: '卡其黃' }
  ]
};

const SYM_POOLS = {
  EASY: ['A', 'B', 'C', '1', '2', '3', '4'],
  HARD: ['永', '和', '平', '安', '福', '壽', '喜', '樂', 'X', 'Y', 'Z'],
  LIMIT: ['0', 'O', '1', 'I', '5', 'S', '8', 'B', '2', 'Z']
};

const BIO_POOLS = {
  EASY: [{ icon: '🐱', name: '貓' }, { icon: '🐶', name: '狗' }, { icon: '🐮', name: '牛' }, { icon: '🐑', name: '羊' }],
  HARD: [{ icon: '🐷', name: '豬' }, { icon: '🐔', name: '雞' }, { icon: '🐍', name: '蛇' }],
  LIMIT: [{ icon: '🐍', name: '蛇' }, { icon: '🐛', name: '蟲' }, { icon: '🕊️', name: '鳥' }, { icon: '🐥', name: '小雞' }]
};

const TOOL_POOLS = {
  EASY: [{ icon: '🚗', name: '車' }, { icon: '✏️', name: '筆' }, { icon: '💡', name: '燈泡' }],
  HARD: [{ icon: '🔨', name: '槌子' }, { icon: '🔧', name: '扳手' }, { icon: '🚲', name: '單車' }],
  LIMIT: [{ icon: '📏', name: '尺' }, { icon: '🗡️', name: '小刀' }, { icon: '🔦', name: '手電筒' }]
};

type GameState = 'IDLE' | 'PLAYING' | 'GAMEOVER';

const FlashJudgment: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem('flash-high-score')) || 0);
  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [lastCorrectCategory, setLastCorrectCategory] = useState<string | null>(null);
  const [errorEmoji, setErrorEmoji] = useState('');
  
  const timerRef = useRef<number | null>(null);

  const getDifficultyPool = (score: number) => {
    if (score < 8) return 'EASY';
    if (score < 20) return 'HARD';
    return 'LIMIT';
  };

  const speak = (text: string, rate = 1.8) => {
    if (!soundEnabled) return;
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = 'zh-TW';
    msg.rate = rate;
    window.speechSynthesis.speak(msg);
  };

  const playTone = (freq: number, type: OscillatorType = 'sine', duration = 0.1) => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + duration);
    } catch (e) {}
  };

  const nextQuestion = useCallback(() => {
    const cats = Object.values(CATEGORIES);
    const category = cats[Math.floor(Math.random() * cats.length)];
    const diff = getDifficultyPool(score);
    let item: any;
    const pick = (pool: any[]) => pool[Math.floor(Math.random() * pool.length)];

    switch (category) {
      case CATEGORIES.COLOR:
        item = pick([...COLOR_POOLS.EASY, ...(diff !== 'EASY' ? COLOR_POOLS.HARD : []), ...(diff === 'LIMIT' ? COLOR_POOLS.LIMIT : [])]);
        break;
      case CATEGORIES.SYMBOLS:
        item = pick([...SYM_POOLS.EASY, ...(diff !== 'EASY' ? SYM_POOLS.HARD : []), ...(diff === 'LIMIT' ? SYM_POOLS.LIMIT : [])]);
        break;
      case CATEGORIES.BIOLOGY:
        item = pick([...BIO_POOLS.EASY, ...(diff !== 'EASY' ? BIO_POOLS.HARD : []), ...(diff === 'LIMIT' ? BIO_POOLS.LIMIT : [])]);
        break;
      case CATEGORIES.TOOLS:
        item = pick([...TOOL_POOLS.EASY, ...(diff !== 'EASY' ? TOOL_POOLS.HARD : []), ...(diff === 'LIMIT' ? TOOL_POOLS.LIMIT : [])]);
        break;
    }
    setCurrentQuestion({ category, item });
  }, [score]);

  const startGame = () => {
    setScore(0);
    setTimeLeft(30);
    setGameState('PLAYING');
    setFeedback(null);
    nextQuestion();
    speak("開始挑戰，加油囉");
  };

  const handleChoice = (selectedCategory: string) => {
    if (gameState !== 'PLAYING') return;

    if (selectedCategory === currentQuestion.category) {
      setScore(s => s + 1);
      setFeedback('correct');
      playTone(800, 'sine');
      setTimeout(() => setFeedback(null), 150);
      nextQuestion();
      
      // 連對勵志
      if ((score + 1) % 10 === 0) {
        speak("太棒了，繼續保持", 2.0);
      }
    } else {
      setFeedback('wrong');
      setLastCorrectCategory(currentQuestion.category);
      setErrorEmoji(ERROR_EMOJIS[Math.floor(Math.random() * ERROR_EMOJIS.length)]);
      playTone(200, 'square', 0.2);
      
      // 隨機俏皮話
      const line = ERROR_LINES[Math.floor(Math.random() * ERROR_LINES.length)];
      speak(line, 2.0);

      setTimeLeft(t => Math.max(0, t - 4));
      setTimeout(() => {
        setFeedback(null);
        setLastCorrectCategory(null);
        nextQuestion();
      }, 700); // 稍微拉長一點點錯誤停留時間，讓幽默感發酵
    }
  };

  useEffect(() => {
    if (gameState === 'PLAYING') {
      timerRef.current = window.setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 0.1) {
            setGameState('GAMEOVER');
            speak("時間到，休息一下吧");
            return 0;
          }
          return prev - 0.1;
        });
      }, 100);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [gameState]);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('flash-high-score', score.toString());
    }
    if (score === 8 || score === 20) {
      playTone(1200, 'sine', 0.4);
      speak("注意，難度進化了");
    }
  }, [score, highScore]);

  const renderQuestion = () => {
    if (!currentQuestion) return null;
    const { category, item } = currentQuestion;

    if (category === CATEGORIES.COLOR) {
      if (item.isMixed) {
        return (
          <div className="flex gap-4">
            {item.colors.map((c: string, i: number) => (
              <div key={i} className="w-20 h-20 md:w-28 md:h-28 rounded-full border-8 border-white shadow-lg animate-pulse" style={{ backgroundColor: c }} />
            ))}
          </div>
        );
      }
      return <div className="w-32 h-32 md:w-44 md:h-44 rounded-[2rem] border-8 border-white shadow-2xl" style={{ backgroundColor: item.value }} />;
    }

    if (category === CATEGORIES.SYMBOLS) {
      return <span className="text-[10rem] md:text-[14rem] font-black text-white drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]">{item}</span>;
    }

    return <span className="text-[10rem] md:text-[14rem] drop-shadow-2xl animate-in fade-in zoom-in">{item.icon_char || item.icon}</span>;
  };

  const currentDiff = getDifficultyPool(score);

  return (
    <div className={`min-h-screen bg-slate-950 text-white flex flex-col items-center p-4 font-sans select-none overflow-hidden transition-colors duration-200 ${feedback === 'correct' ? 'bg-emerald-900' : feedback === 'wrong' ? 'bg-rose-950' : ''}`}>
      
      {/* 頂部資訊列 */}
      <div className="w-full max-w-xl flex justify-between items-center py-4 px-6 bg-slate-900 rounded-[2.5rem] border-4 border-slate-800 shadow-2xl z-20">
        <div className="text-left">
          <div className="text-[0.6rem] font-bold text-slate-500 uppercase tracking-tighter">Score</div>
          <div className="text-4xl font-black text-yellow-400">{score}</div>
        </div>
        
        <div className="flex flex-col items-center">
          <div className={`text-5xl font-black transition-colors ${timeLeft < 8 ? 'text-rose-500 animate-pulse' : 'text-white'}`}>
            {timeLeft.toFixed(1)}<span className="text-xl">s</span>
          </div>
          <div className={`px-4 py-1 rounded-full text-[0.7rem] font-black mt-1 uppercase tracking-widest ${currentDiff === 'EASY' ? 'bg-slate-700 text-slate-300' : currentDiff === 'HARD' ? 'bg-blue-600 text-white' : 'bg-orange-500 text-white animate-bounce'}`}>
             {currentDiff === 'EASY' ? '新手上路' : currentDiff === 'HARD' ? '大腦全開' : '極限挑戰'}
          </div>
        </div>

        <div className="text-right">
          <div className="text-[0.6rem] font-bold text-slate-500 uppercase tracking-tighter">Best</div>
          <div className="text-4xl font-black text-emerald-400">{highScore}</div>
        </div>
      </div>

      {/* 遊戲核心區 */}
      <div className="flex-1 w-full max-w-2xl flex flex-col items-center justify-center gap-4 relative py-4">
        
        {/* 上方按鈕區 */}
        <div className="w-full flex justify-between gap-4">
          <button onClick={() => handleChoice(CATEGORIES.COLOR)} className={`flex-1 aspect-video md:aspect-[4/3] bg-gradient-to-br from-rose-500 to-orange-600 rounded-[2.5rem] border-8 shadow-xl flex flex-col items-center justify-center group active:scale-90 transition-all ${lastCorrectCategory === CATEGORIES.COLOR ? 'border-yellow-400 scale-110 ring-8 ring-yellow-400/50' : 'border-white/20'}`}>
            <span className="text-6xl md:text-7xl group-hover:scale-110 transition-transform">🌈</span>
            <span className="text-2xl font-black mt-1">顏色</span>
          </button>
          
          <button onClick={() => handleChoice(CATEGORIES.SYMBOLS)} className={`flex-1 aspect-video md:aspect-[4/3] bg-gradient-to-br from-blue-500 to-indigo-600 rounded-[2.5rem] border-8 shadow-xl flex flex-col items-center justify-center group active:scale-90 transition-all ${lastCorrectCategory === CATEGORIES.SYMBOLS ? 'border-yellow-400 scale-110 ring-8 ring-yellow-400/50' : 'border-white/20'}`}>
            <div className="flex gap-2">
              <span className="text-4xl md:text-5xl group-hover:rotate-12 transition-transform">🔠</span>
              <span className="text-4xl md:text-5xl group-hover:-rotate-12 transition-transform">🔢</span>
            </div>
            <span className="text-2xl font-black mt-1">文字數字</span>
          </button>
        </div>

        {/* 中間表演區 */}
        <div className={`relative w-full aspect-square max-h-[35vh] bg-slate-900 border-[10px] rounded-[3.5rem] shadow-inner flex items-center justify-center overflow-hidden transition-all duration-100 ${feedback === 'wrong' ? 'border-rose-500 animate-shake scale-95' : 'border-slate-800'}`}>
          {gameState === 'PLAYING' ? (
            <div className="flex items-center justify-center w-full h-full p-4 text-center">
               {feedback === 'wrong' ? (
                 <div className="flex flex-col items-center animate-bounce">
                    <span className="text-[10rem] drop-shadow-2xl">{errorEmoji}</span>
                 </div>
               ) : renderQuestion()}
            </div>
          ) : (
            <div className="text-center p-6">
               <div className="text-7xl mb-4">😜</div>
               <p className="text-2xl font-black text-slate-500">笑一個，大腦更靈活！</p>
            </div>
          )}
          
          {feedback === 'wrong' && (
             <div className="absolute inset-0 bg-rose-500/10 flex items-center justify-center pointer-events-none">
                <span className="text-[15rem] font-black text-rose-500/20">X</span>
             </div>
          )}
        </div>

        {/* 下方按鈕區 */}
        <div className="w-full flex justify-between gap-4">
          <button onClick={() => handleChoice(CATEGORIES.BIOLOGY)} className={`flex-1 aspect-video md:aspect-[4/3] bg-gradient-to-br from-emerald-500 to-teal-600 rounded-[2.5rem] border-8 shadow-xl flex flex-col items-center justify-center group active:scale-90 transition-all ${lastCorrectCategory === CATEGORIES.BIOLOGY ? 'border-yellow-400 scale-110 ring-8 ring-yellow-400/50' : 'border-white/20'}`}>
            <span className="text-6xl md:text-7xl group-hover:bounce transition-transform">🐶</span>
            <span className="text-2xl font-black mt-1">生物</span>
          </button>
          
          <button onClick={() => handleChoice(CATEGORIES.TOOLS)} className={`flex-1 aspect-video md:aspect-[4/3] bg-gradient-to-br from-amber-500 to-yellow-600 rounded-[2.5rem] border-8 shadow-xl flex flex-col items-center justify-center group active:scale-90 transition-all ${lastCorrectCategory === CATEGORIES.TOOLS ? 'border-yellow-400 scale-110 ring-8 ring-yellow-400/50' : 'border-white/20'}`}>
            <span className="text-6xl md:text-7xl group-hover:rotate-45 transition-transform">🔧</span>
            <span className="text-2xl font-black mt-1">工具</span>
          </button>
        </div>

      </div>

      {/* 啟動/結算 覆蓋層 */}
      {(gameState === 'IDLE' || gameState === 'GAMEOVER') && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-xl z-50 flex flex-col items-center justify-center p-8 text-center">
          {gameState === 'GAMEOVER' && (
            <div className="mb-8 animate-in zoom-in">
              <h2 className="text-6xl font-black text-rose-500 mb-2">玩累了嗎？</h2>
              <div className="bg-slate-900 p-8 rounded-[3rem] border-4 border-slate-800 shadow-2xl inline-block">
                <p className="text-xl font-bold text-slate-400 mb-2 uppercase tracking-widest">最終得分</p>
                <p className="text-9xl font-black text-yellow-400 leading-none">{score}</p>
                {score >= highScore && score > 0 && <p className="text-2xl text-emerald-400 font-black mt-4 animate-bounce">🎊 這是新的傳說！ 🎊</p>}
              </div>
            </div>
          )}
          
          {gameState === 'IDLE' && (
             <div className="mb-12">
                <h1 className="text-6xl font-black text-white mb-2">閃擊判觀 <span className="text-yellow-400">Funny</span></h1>
                <p className="text-xl text-slate-400">連按錯都很好玩的訓練</p>
             </div>
          )}

          <div className="max-w-md w-full space-y-6">
            <button onClick={startGame} className="w-full py-8 bg-yellow-400 text-black rounded-[2.5rem] text-5xl font-black shadow-[0_12px_0_rgba(180,140,0,1)] active:translate-y-2 active:shadow-none transition-all border-4 border-black">
              {gameState === 'IDLE' ? '來玩吧！' : '再笑一次'}
            </button>
            <div className="grid grid-cols-2 gap-4 text-slate-500 font-bold text-sm">
               <div className="bg-slate-900/50 p-3 rounded-2xl border border-slate-800">🚀 越快越刺激</div>
               <div className="bg-slate-900/50 p-3 rounded-2xl border border-slate-800">😜 搞笑反饋</div>
               <div className="bg-slate-900/50 p-3 rounded-2xl border border-slate-800 col-span-2">💡 分類：顏色、符號、生物、工具</div>
            </div>
          </div>
        </div>
      )}

      {/* 靜音控制 */}
      <button onClick={() => setSoundEnabled(!soundEnabled)} className="fixed bottom-6 right-6 w-16 h-16 bg-slate-800/80 backdrop-blur rounded-full flex items-center justify-center border-2 border-slate-700 z-50 hover:bg-slate-700 transition-colors">
        <span className="text-3xl">{soundEnabled ? '🔊' : '🔇'}</span>
      </button>

      <style>{`
        @keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-15px); } }
        .animate-bounce { animation: bounce 0.6s infinite; }
        @keyframes shake { 0%, 100% { transform: translateX(0) rotate(0); } 25% { transform: translateX(-15px) rotate(-5deg); } 75% { transform: translateX(15px) rotate(5deg); } }
        .animate-shake { animation: shake 0.2s ease-in-out infinite; }
        .fade-in { animation: fadeIn 0.2s ease-out; }
        .zoom-in { animation: zoomIn 0.2s ease-out; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes zoomIn { from { transform: scale(0.5); } to { transform: scale(1); } }
      `}</style>
    </div>
  );
};

const container = document.getElementById('root');
if (container) { const root = createRoot(container); root.render(<FlashJudgment />); }
