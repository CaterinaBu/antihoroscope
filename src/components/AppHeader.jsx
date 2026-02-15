import { PanelHeader, PanelHeaderButton } from "@vkontakte/vkui";
import { Icon28MenuOutline } from "@vkontakte/icons";

export default function AppHeader({ onMenuClick, available }) {
  return (
    <PanelHeader
      before={
        <PanelHeaderButton onClick={onMenuClick}>
          <Icon28MenuOutline />
        </PanelHeaderButton>
      }
      after={
        <span style={{ fontSize: 14 }}>
          Доступно: {available}
        </span>
      }
    >
      Антигороскоп
    </PanelHeader>
  );
}
