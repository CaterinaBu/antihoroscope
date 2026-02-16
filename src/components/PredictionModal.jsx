import {
  ModalCard,
  Button,
  Div
} from "@vkontakte/vkui";

export default function PredictionModal({
  id,
  message,
  onClose,
  onAgain
}) {
  return (
    <ModalCard
      id={id}
      header="Ваше предсказание"
      onClose={onClose}
    >
      <Div style={{ marginBottom: 16 }}>
        {message}
      </Div>

      <Button
        size="l"
        mode="primary"
        stretched
        style={{ marginBottom: 8 }}
        onClick={onAgain}
      >
        Ещё предсказание
      </Button>

      <Button
        size="l"
        mode="secondary"
        stretched
        style={{ marginBottom: 8 }}
        onClick={() =>
          navigator.share
            ? navigator.share({ text: message })
            : alert("Поделиться пока недоступно")
        }
      >
        Поделиться
      </Button>

      <Button
        size="l"
        mode="tertiary"
        stretched
        onClick={onClose}
      >
        Закрыть
      </Button>
    </ModalCard>
  );
}
