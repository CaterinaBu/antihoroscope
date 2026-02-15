import {
  PanelHeader,
  PanelHeaderButton,
  Button,
  Text
} from "@vkontakte/vkui";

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
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%"
        }}
      >
        {/* Название */}
        <div style={{ fontWeight: 600 }}>{title}</div>

        {/* Правая часть */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12
          }}
        >
          <Text weight="regular">
            Доступно: {available}
          </Text>

          {timeLeft > 0 ? (
            <Text style={{ opacity: 0.6 }}>
              {formatTime(timeLeft)}
            </Text>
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
      </div>
    </PanelHeader>
  );
}
