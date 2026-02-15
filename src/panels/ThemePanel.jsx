import { Panel, Group, Div, Radio } from "@vkontakte/vkui";
import AppHeader from "../components/AppHeader";

export default function ThemePanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel,
  theme,
  setTheme,
  accent,
  setAccent
}) {
  return (
    <Panel id={id}>


      <AppHeader
        title="Антигороскоп"
        available={available}
        onFreeClick={onFreeClick}
        timeLeft={timeLeft}
      />
      
      <Group>
        <Div><b>Основная тема</b></Div>

        <Radio
          name="theme"
          value="light"
          checked={theme === "light"}
          onChange={() => setTheme("light")}
        >
          Светлая
        </Radio>

        <Radio
          name="theme"
          value="dark"
          checked={theme === "dark"}
          onChange={() => setTheme("dark")}
        >
          Тёмная
        </Radio>
      </Group>

      <Group>
        <Div><b>Акцентный цвет</b></Div>

        <Radio
          name="accent"
          value="orange"
          checked={accent === "orange"}
          onChange={() => setAccent("orange")}
        >
          Оранжевый
        </Radio>

        <Radio
          name="accent"
          value="purple"
          checked={accent === "purple"}
          onChange={() => setAccent("purple")}
        >
          Фиолетовый
        </Radio>
      </Group>
    </Panel>
  );
}
