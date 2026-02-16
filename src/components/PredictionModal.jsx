import {
  ModalRoot,
  ModalCard,
  Button,
  Div
} from "@vkontakte/vkui";

export default function PredictionModal({
  activeModal,
  message,
  onClose,
  onMore
}) {
  return (
    <ModalRoot activeModal={activeModal}>
      <ModalCard
        id="prediction"
        onClose={onClose}
        header="Ваше предсказание"
      >
        <Div style={{ marginBottom: 16 }}>
          {message}
        </Div>

        <Div style={{ display: "flex", gap: 8, flexDirection: "column" }}>
          <Button
            size="l"
            mode="primary"
            stretched
            onClick={() => {
              navigator.clipboard.writeText(message);
            }}
          >
            Поделиться
          </Button>

          <Button
            size="l"
            mode="secondary"
            stretched
            onClick={onMore}
          >
            Ещё предсказание
          </Button>

          <Button
            size="l"
            mode="tertiary"
            stretched
            onClick={onClose}
          >
            Закрыть
          </Button>
        </Div>
      </ModalCard>
    </ModalRoot>
  );
}
