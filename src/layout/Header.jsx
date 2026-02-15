import {
  PanelHeader,
  PanelHeaderButton,
  Group,
  Div,
  Button
} from "@vkontakte/vkui";

export default function Header({
  title,
  contextOpened,
  setContextOpened,
  switchPanel,
  available,
  handleFree,
  timeLeft,
  formatTime
}) {
  return (
    <PanelHeader
      before={
        <PanelHeaderButton onClick={() => setContextOpened(!contextOpened)}>
          ☰
        </PanelHeaderButton>
      }
    >
      <div style={{ display: "flex", justifyContent: "space-between", width: "100%" }}>
        <span>{title}</span>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span>Доступно: {available}</span>

          <Button
            size="s"
            mode="primary"
            disabled={timeLeft > 0}
            onClick={handleFree}
          >
            {timeLeft > 0 ? formatTime(timeLeft) : "Бесплатно"}
          </Button>
        </div>
      </div>
    </PanelHeader>
  );
}
