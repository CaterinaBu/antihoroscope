import {
  PanelHeader,
  PanelHeaderButton
} from "@vkontakte/vkui";
import { Icon28Menu } from "@vkontakte/icons";

export default function AppHeader({
  openMenu,
  available
}) {
  return (
    <PanelHeader
      before={
        <PanelHeaderButton onClick={openMenu}>
          <Icon28Menu />
        </PanelHeaderButton>
      }
    >
      Антигороскоп
    </PanelHeader>
  );
}
