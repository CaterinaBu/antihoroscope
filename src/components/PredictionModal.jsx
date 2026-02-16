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
      header="Ваше предсказание"
    >
      <div style={{ marginBottom: 20 }}>
        {message}
      </div>

      <Button stretched mode="primary" onClick={onAgain}>
        Ещё предсказание
      </Button>

      <Button
        stretched
        mode="secondary"
        style={{ marginTop: 10 }}
        onClick={() => navigator.share?.({ text: message })}
      >
        Поделиться
      </Button>

      <Button
        stretched
        mode="tertiary"
        style={{ marginTop: 10 }}
        onClick={onClose}
      >
        Закрыть
      </Button>
    </ModalCard>
  );
}
