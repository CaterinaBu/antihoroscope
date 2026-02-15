import { PanelHeader, PanelHeaderButton, Button } from "@vkontakte/vkui";
import { Icon28Menu } from "@vkontakte/icons";

export default function AppHeader({
  title,
  contextOpened,
  setContextOpened,
  available,
  handleFree,
  timeLeft,
  formatTime
}) {
  return (
    <PanelHeader
      left={
        <PanelHeaderButton onClick={() => setContextOpened(!contextOpened)}>
          <Icon28Menu />
        </PanelHeaderButton>
      }
    >
      {title}

      <div style={{
        position: "absolute",
        right: 12,
        display: "flex",
        alignItems: "center",
        gap: 8
      }}>
        <span>Доступно: {available}</span>

        {timeLeft === 0 ? (
          <Button size="s" mode="primary" onClick={handleFree}>
            Бесплатно
          </Button>
        ) : (
          <span style={{ fontSize: 12 }}>
            {formatTime(timeLeft)}
          </span>
        )}
      </div>
    </PanelHeader>
  );
}
