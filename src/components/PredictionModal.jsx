import { ModalRoot, ModalCard, Button } from "@vkontakte/vkui";

export default function PredictionModal({
  activeModal,
  message,
  onClose
}) {
  return (
    <ModalRoot activeModal={activeModal}>
      <ModalCard
        id="prediction"
        onClose={onClose}
        header="Ваше предсказание"
      >
        <div style={{ marginBottom: 20 }}>
          {message}
        </div>

        <Button stretched mode="primary" onClick={onClose}>
          Закрыть
        </Button>
      </ModalCard>
    </ModalRoot>
  );
}
