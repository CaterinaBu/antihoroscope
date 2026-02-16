import { ModalCard, Button } from "@vkontakte/vkui";
import "./PredictionModal.css";

export default function PredictionModal({
  id,
  message,
  onClose,
  onAgain
}) {
  return (
    <ModalCard
      id={id}
      onClose={onClose}
      header={<span className="prediction-header">Ваше предсказание</span>}
    >
      <div className="prediction-text">
        {message}
      </div>

      <Button
        stretched
        mode="primary"
        className="prediction-button"
        onClick={onAgain}
      >
        ✨ Ещё предсказание
      </Button>

      <Button
        stretched
        mode="secondary"
        className="prediction-button"
        onClick={() =>
          navigator.share?.({
            text: message
          })
        }
      >
        🔮 Поделиться
      </Button>

      <Button
        stretched
        mode="tertiary"
        onClick={onClose}
      >
        Закрыть
      </Button>
    </ModalCard>
  );
}
