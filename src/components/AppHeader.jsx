import { PanelHeader, PanelHeaderButton, Button } from "@vkontakte/vkui";
import { Icon28MenuOutline } from "@vkontakte/icons";

export default function AppHeader({
  onMenuClick,
  available,
  onFreeClick,
  canClaimFree,
  timeLeft
}) {
  return (
    <PanelHeader
      before={
        <PanelHeaderButton onClick={onMenuClick} aria-label="Открыть меню">
          <Icon28MenuOutline />
        </PanelHeaderButton>
      }
      after={
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13
          }}
        >
          <span>Доступно: {available}</span>

          <Button
            size="s"
            mode={canClaimFree ? "primary" : "secondary"}
            disabled={!canClaimFree}
            onClick={onFreeClick}
          >
            {canClaimFree ? "Бесплатно" : timeLeft}
          </Button>
        </div>
      }
    >
      Антигороскоп
    </PanelHeader>
  );
}
