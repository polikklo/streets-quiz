import './Results.css';

export default function Results({ score, total, errors, onRestart }) {
  const percentage = Math.round((score / total) * 100);
  const correctCount = score;

  return (
    <div className="results">
      <h2 className="results__title">РЕЗУЛЬТАТ</h2>

      <div className="results__card">
        <span className="results__score">{correctCount}</span>
        <span className="results__total">правильных ответов из {total}</span>
        <span className="results__percent">({percentage}%)</span>
      </div>

      {errors.length > 0 && (
        <div className="results__section">
          <h3 className="results__section-title">ОШИБКИ</h3>
          <ul className="results__list">
            {errors.map((err, i) => (
              <li key={i} className="results__item">
                <span className="results__wrong">{err.wrong}</span>
                <span className="results__arrow">→</span>
                <span className="results__correct">{err.correct}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {errors.length === 0 && (
        <p className="results__perfect">Все правильно!</p>
      )}

      <button className="results__btn" onClick={onRestart}>
        Начать заново
      </button>
    </div>
  );
}
