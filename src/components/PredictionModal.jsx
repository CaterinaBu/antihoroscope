import { ModalCard, Button, Div } from "@vkontakte/vkui";
import bridge from "@vkontakte/vk-bridge";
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
  const handleShare = async () => {
    try {
      await bridge.send("VKWebAppShowWallPostBox", {
        message:
          "🔮 Смотрите, что мне предсказал Антигороскоп!\n\n" +
          message +
          "\n\nПопробуйте и вы 👉 https://vk.com/appXXXXXXX",
        attachments: "photo-XXXX_YYYY" // ← сюда вставишь ID своей картинки
      });
    } catch (error) {
      console.log("Ошибка публикации:", error);
    }
  };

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
        <div
          className={`prediction-text ${
            noGenerations ? "prediction-empty" : ""
          }`}
        >
          {message}
        </div>

        <div className="prediction-buttons">
          {noGenerations ? (
            <>
              <Button
                stretched
                mode="primary"
                className="ad-button"
                onClick={onAd}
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

              <Button stretched mode="secondary" onClick={handleShare}>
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
