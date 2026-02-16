import { ModalCard, Button } from "@vkontakte/vkui";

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
      header={
        <div style={{ 
          fontSize: 16, 
          fontWeight: 500 
        }}>
          Ваше предсказание
        </div>
      }
    >
      {/* Текст предсказания */}
      <div
        style={{
          fontSize: 20,
          lineHeight: "28px",
          marginTop: 12,
          marginBottom: 28,
          textAlign: "center"
        }}
      >
        {message}
      </div>

      {/* Кнопки */}
      <Button
        stretched
        size="l"
        mode="primary"
        style={{ marginBottom: 12 }}
        onClick={onAgain}
      >
        Ещё предсказание
      </Button>

      <Button
        stretched
        size="l"
        mode="secondary"
        style={{ marginBottom: 12 }}
        onClick={() =>
          navigator.share?.({
            text: message
          })
        }
      >
        Поделиться
      </Button>

      <Button
        stretched
        size="l"
        mode="tertiary"
        onClick={onClose}
      >
        Закрыть
      </Button>
    </ModalCard>
  );
}
