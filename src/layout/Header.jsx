import {
  PanelHeader,
  PanelHeaderButton,
  PanelHeaderContext,
  Group,
  Cell
} from "@vkontakte/vkui";
import { Icon28Menu } from "@vkontakte/icons";

export default function Header({
  title,
  contextOpened,
  setContextOpened,
  switchPanel
}) {
  const Menu = () => (
    <Group>
      <Cell onClick={() => switchPanel("home")}>Предсказания</Cell>
      <Cell onClick={() => switchPanel("zodiac")}>По знакам зодиака</Cell>
      <Cell onClick={() => switchPanel("adult")}>18+</Cell>
      <Cell onClick={() => switchPanel("theme")}>Тема</Cell>
      <Cell onClick={() => switchPanel("about")}>О нас</Cell>
    </Group>
  );

  return (
    <>
      <PanelHeader
        before={
          <PanelHeaderButton
            onClick={() => setContextOpened(!contextOpened)}
          >
            <Icon28Menu />
          </PanelHeaderButton>
        }
      >
        {title}
      </PanelHeader>

      <PanelHeaderContext opened={contextOpened}>
        <Menu />
      </PanelHeaderContext>
    </>
  );
}
