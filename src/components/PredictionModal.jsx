import {
  ModalRoot,
  ModalCard,
  Button
} from "@vkontakte/vkui";

export default function PredictionModal({
  activeModal,
  message,
  onClose,
  onAgain
}) {
  return (
    <ModalRoot activeModal={activeModal}>
      <ModalCard
        id="message"
        onClose={onClose}
        header="Ваше предсказание"
      >
        <div style={{ marginBottom: 20 }}>
          {message}
        </div>

        <Button
          stretched
          mode="primary"
          style={{ marginBottom: 10 }}
          onClick={onAgain}
        >
          Ещё предсказание
        </Button>

        <Button
          stretched
          mode="secondary"
          style={{ marginBottom: 10 }}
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
          mode="tertiary"
          onClick={onClose}
        >
          Закрыть
        </Button>
      </ModalCard>
    </ModalRoot>
  );
}
