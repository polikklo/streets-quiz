import { useState, useMemo, useEffect } from 'react';
import { streets } from '../data/streets';
import QuizMap from './QuizMap';
import Results from './Results';
import { saveRound } from '../lib/saveRound';
import './Quiz.css';

// Ключи localStorage для текущего пользователя
function currentKey(userId) {
  return `mock_current_${userId}`;
}

// Генерация уникального roundId для каждого раунда
function generateRoundId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Валидация восстановленных данных
function isValidData(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.level !== 'easy' && data.level !== 'hard') return false;
  const count = streets.filter((s) => s.level === data.level).length;
  if (typeof data.index !== 'number') return false;
  if (!Number.isInteger(data.index) || data.index < 0 || data.index >= count) return false;
  if (!Array.isArray(data.answers)) return false;
  for (const answer of data.answers) {
    if (!answer || typeof answer !== 'object') return false;
    if (typeof answer.wrong !== 'string' || typeof answer.correct !== 'string') return false;
    if (typeof answer.isCorrect !== 'boolean') return false;
  }
  if (data.answers.length > count) return false;
  return true;
}

export default function Quiz({ userId, onLogout }) {
  const [isRestored, setIsRestored] = useState(false);
  const [started, setStarted] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(null); // null | 'easy' | 'hard'
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [roundId, setRoundId] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null); // 'saving' | 'saved' | 'error'

  const levelStreets = useMemo(
    () => (selectedLevel ? streets.filter((s) => s.level === selectedLevel) : streets),
    [selectedLevel]
  );
  const currentStreet = levelStreets[index];
  const options = useMemo(
    () => generateOptions(currentStreet, levelStreets),
    [currentStreet, levelStreets]
  );
  const isLast = index === levelStreets.length - 1;

  useEffect(() => {
    setSelected(null);
  }, [index]);

  // Восстановление прогресса из localStorage при монтировании
  useEffect(() => {
    try {
      const saved = localStorage.getItem(currentKey(userId));
      if (!saved) return;
      const data = JSON.parse(saved);
      if (!isValidData(data)) {
        localStorage.removeItem(currentKey(userId));
        return;
      }
      const count = streets.filter((s) => s.level === data.level).length;
      setStarted(true);
      setSelectedLevel(data.level);
      setIndex(data.index);
      setAnswers(data.answers);
      setSelected(null);
      setRoundId(data.roundId || null);
      if (data.answers.length >= count) {
        setShowResults(true);
      }
    } catch (e) {
      try {
        localStorage.removeItem(currentKey(userId));
      } catch (e2) {
        // Игнорируем
      }
    } finally {
      setIsRestored(true);
    }
  }, [userId]);

  // Автосохранение прогресса при каждом изменении (только после восстановления)
  useEffect(() => {
    if (!isRestored) return;
    if (!selectedLevel) return;
    if (started && !showResults) {
      try {
        localStorage.setItem(
          currentKey(userId),
          JSON.stringify({
            index,
            answers,
            roundId,
            level: selectedLevel,
            resultSaved: false,
          })
        );
      } catch (e) {
        // storage full or unavailable
      }
    }
  }, [isRestored, started, selectedLevel, index, answers, showResults, roundId, userId]);

  // Сохранение завершённой игры в Supabase (ровно один раз)
  useEffect(() => {
    if (!showResults || !selectedLevel) return;
    if (answers.length < levelStreets.length || answers.length === 0) return;
    if (saveStatus !== null) return;
    if (!roundId) return;

    // Проверка resultSaved: если уже сохранено — не отправляем повторно
    try {
      const current = JSON.parse(localStorage.getItem(currentKey(userId)) || '{}');
      if (current.resultSaved === true) {
        setSaveStatus('saved');
        return;
      }
    } catch (e) {
      // ignore
    }

    setSaveStatus('saving');

    const score = answers.filter((a) => a.isCorrect).length;
    const errors = answers.filter((a) => !a.isCorrect);

    saveRound({
      userId,
      roundId,
      score,
      total: levelStreets.length,
      errors,
      level: selectedLevel,
    })
      .then((result) => {
        if (result.ok) {
          setSaveStatus('saved');
          localStorage.setItem(
            currentKey(userId),
            JSON.stringify({
              index,
              answers,
              roundId,
              level: selectedLevel,
              resultSaved: true,
            })
          );
        } else {
          setSaveStatus('error');
        }
      })
      .catch(() => {
        setSaveStatus('error');
      });
  }, [showResults, answers, roundId, userId, saveStatus, index, selectedLevel, levelStreets]);

  const handleStart = () => {
    setStarted(true);
  };

  const handleSelectLevel = (level) => {
    setRoundId(generateRoundId());
    setSelectedLevel(level);
  };

  const handleSelect = (name) => {
    if (selected) return;
    setSelected(name);
    const isCorrect = name === currentStreet.name;
    setAnswers((prev) => [...prev, { wrong: name, correct: currentStreet.name, isCorrect }]);
  };

  const handleNext = () => {
    if (isLast) setShowResults(true);
    else setIndex((i) => i + 1);
  };

  const handleRestart = () => {
    setIndex(0);
    setSelected(null);
    setAnswers([]);
    setShowResults(false);
    setStarted(true);
    setSelectedLevel(null);
    setRoundId(null);
    setSaveStatus(null);
    try {
      localStorage.removeItem(currentKey(userId));
    } catch (e) {
      // storage error
    }
  };

  const handleRetry = () => {
    setSaveStatus(null);
  };

  if (!started) {
    return (
      <div className="splash">
        <div className="splash__content">
          <h1 className="splash__title">Петроградский знаток</h1>
          <p className="splash__subtitle">Пройди тест, угадай все улицы</p>
          <button className="splash__btn" onClick={handleStart}>
            Начать
          </button>
          <button className="login__switch" onClick={onLogout}>
            Выйти
          </button>
        </div>
      </div>
    );
  }

  if (!selectedLevel) {
    return (
      <div className="splash">
        <div className="splash__content">
          <h1 className="splash__title">Выберите уровень</h1>
          <p className="splash__subtitle">10 вопросов выбранной сложности</p>
          <button className="splash__btn" onClick={() => handleSelectLevel('easy')}>
            Лёгкий
          </button>
          <button className="splash__btn" onClick={() => handleSelectLevel('hard')}>
            Сложный
          </button>
          <button className="login__switch" onClick={onLogout}>
            Выйти
          </button>
        </div>
      </div>
    );
  }

  if (levelStreets.length < 4) {
    return (
      <div className="empty-list">
        <p>Недостаточно данных для викторины.</p>
        <p>Нужно минимум 4 улицы, чтобы было 4 варианта ответа.</p>
      </div>
    );
  }

  if (showResults) {
    const score = answers.filter((a) => a.isCorrect).length;
    const errors = answers.filter((a) => !a.isCorrect);
    return (
      <div className="results-wrap">
        <Results score={score} total={levelStreets.length} errors={errors} onRestart={handleRestart} />
        <button className="login__switch" onClick={onLogout}>
          Выйти
        </button>
      </div>
    );
  }

  return (
    <div className="quiz">
      <div className="quiz__header">
        <span className="quiz__progress">
          {index + 1} ИЗ {levelStreets.length}
        </span>
      </div>

      <p className="quiz__question">Как называется эта улица?</p>

      <div className="quiz__map-wrap">
        <QuizMap coords={currentStreet.coords} />
      </div>

      <div className="quiz__options">
        {options.map((name) => {
          let variant = 'default';
          if (selected) {
            if (name === currentStreet.name) variant = 'correct';
            else if (name === selected) variant = 'wrong';
            else variant = 'muted';
          }
          return (
            <button
              key={name}
              className="quiz__option"
              data-variant={variant}
              disabled={!!selected}
              onClick={() => handleSelect(name)}
            >
              {name}
            </button>
          );
        })}
      </div>

      {selected && (
        <button className="quiz__next" onClick={handleNext}>
          {isLast ? 'Показать результат' : 'Далее'}
        </button>
      )}
    </div>
  );
}

function generateOptions(correct, pool) {
  const others = pool.filter((s) => s.name !== correct.name);
  const shuffled = shuffleArray([...others]);
  const wrong = shuffled.slice(0, 3).map((s) => s.name);
  return shuffleArray([correct.name, ...wrong]);
}

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}