import { ModalRoot, ModalCard, Button } from "@vkontakte/vkui";

export default function PredictionModal({
  activeModal,
  message,
  onClose,
  onAgain
}) {
  return (
    <ModalRoot activeModal={activeModal} onClose={onClose}>
      <ModalCard
        id="message"
        onClose={onClose}
        header="Ваше предсказание"
        actions={[
          <Button
            key="again"
            mode="primary"
            stretched
            onClick={onAgain}
          >
            Ещё предсказание
          </Button>,

          <Button
            key="share"
            mode="secondary"
            stretched
            onClick={() =>
              navigator.share
                ? navigator.share({ text: message })
                : alert("Функция шаринга недоступна")
            }
          >
            Поделиться
          </Button>,

          <Button
            key="close"
            mode="tertiary"
            stretched
            onClick={onClose}
          >
            Закрыть
          </Button>
        ]}
      >
        {message}
      </ModalCard>
    </ModalRoot>
  );
}
