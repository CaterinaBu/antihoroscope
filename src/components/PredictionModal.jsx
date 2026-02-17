import { ModalCard, Button, Div } from "@vkontakte/vkui";
import { showRewardedAd } from "../utils/ads";
import "./PredictionModal.css";

export default function PredictionModal({
  id,
  message,
  onClose,
  onAgain,
  noGenerations,
  onAd,
  onShop
}) {
  return (
    <ModalCard
      id={id}
      onClose={onClose}
      header={
        <span className="prediction-header">
          Ваше предсказание
        </span>
      }
    >
      <Div className="prediction-content">
        <div className={`prediction-text ${noGenerations ? "prediction-empty" : ""}`}>
          {message}
        </div>

        <div className="prediction-buttons">
          {noGenerations ? (
            <>
              <Button
  stretched
  mode="primary"
  className="ad-button"
  onClick={() =>
    showRewardedAd(() => {
      onReward?.();
      onClose();
    })
  }
>
  Смотреть рекламу
</Button>


              <Button stretched mode="secondary" onClick={onShop}>
                Перейти в магазин
              </Button>

              <Button stretched mode="tertiary" onClick={onClose}>
                Закрыть
              </Button>
            </>
          ) : (
            <>
              <Button stretched mode="primary" onClick={onAgain}>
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

              <Button stretched mode="tertiary" onClick={onClose}>
                Закрыть
              </Button>
            </>
          )}
        </div>
      </Div>
    </ModalCard>
  );
}
