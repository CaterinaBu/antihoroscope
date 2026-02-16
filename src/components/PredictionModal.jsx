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
      className="prediction-modal"
    >
      <div className="prediction-header">
        Ваше предсказание
      </div>

      <div className="prediction-text">
        {message}
      </div>

      <div className="prediction-buttons">
        <Button
          stretched
          mode="primary"
          onClick={onAgain}
        >
          Ещё предсказание
        </Button>

        <Button
          stretched
          mode="secondary"
          onClick={() =>
            navigator.share?.({ text: message })
          }
        >
          Поделиться
        </Button>

        <Button
          stretched
          mode="tertiary"
          onClick={onClose}
        >
          Закрыть
        </Button>
      </div>
    </ModalCard>
  );
}
