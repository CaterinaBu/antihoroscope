import {
  ModalRoot,
  ModalPage,
  ModalPageHeader,
  Group,
  Div,
  Button,
  Spacing
} from "@vkontakte/vkui";

export default function PredictionModal({
  activeModal,
  message,
  onClose,
  onAgain
}) {
  return (
    <ModalRoot activeModal={activeModal} onClose={onClose}>
      <ModalPage
        id="prediction"
        onClose={onClose}
        header={<ModalPageHeader>Ваше предсказание</ModalPageHeader>}
      >
        <Group>
          <Div style={{ textAlign: "center", fontSize: 16 }}>
            {message}
          </Div>

          <Spacing size={16} />

          {/* Кнопка "Ещё предсказание" */}
          <Button
            size="l"
            mode="primary"
            stretched
            onClick={onAgain}
          >
            Ещё предсказание
          </Button>

          <Spacing size={8} />

          {/* Кнопка "Поделиться" */}
          <Button
            size="l"
            mode="secondary"
            stretched
            onClick={() =>
              navigator.share
                ? navigator.share({ text: message })
                : alert("Функция шаринга недоступна")
            }
          >
            Поделиться
          </Button>

          <Spacing size={8} />

          {/* Закрыть */}
          <Button
            size="l"
            mode="tertiary"
            stretched
            onClick={onClose}
          >
            Закрыть
          </Button>
        </Group>
      </ModalPage>
    </ModalRoot>
  );
}
