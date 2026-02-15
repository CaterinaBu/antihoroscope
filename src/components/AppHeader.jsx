import { PanelHeader, Button } from "@vkontakte/vkui";

export default function AppHeader({
  activePanel,
  switchPanel,
  available,
  handleFree,
  timeLeft,
  formatTime
}) {
  return (
    <PanelHeader
      before={
        <Button
          mode="tertiary"
          size="s"
          onClick={() =>
            switchPanel(activePanel === "home" ? "about" : "home")
          }
        >
          Меню
        </Button>
      }
      after={
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 14 }}>
            Доступно: {available}
          </span>

          {timeLeft > 0 ? (
            <span style={{ fontSize: 12 }}>
              {formatTime(timeLeft)}
            </span>
          ) : (
            <Button
              size="s"
              mode="primary"
              onClick={handleFree}
            >
              Бесплатно
            </Button>
          )}
        </div>
      }
    >
      Антигороскоп
    </PanelHeader>
  );
}
