import { PanelHeader, Button } from "@vkontakte/vkui";

export default function AppHeader({
  title,
  available,
  claimFree,
  timeLeft,
  formatTime
}) {
  return (
    <PanelHeader
      after={
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 14 }}>
            Доступно: {available}
          </span>

          <Button
            size="s"
            mode="primary"
            disabled={timeLeft > 0}
            onClick={claimFree}
          >
            {timeLeft > 0 ? formatTime() : "Бесплатно"}
          </Button>
        </div>
      }
    >
      {title}
    </PanelHeader>
  );
}
