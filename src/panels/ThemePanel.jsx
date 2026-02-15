import { Panel, Group, Div, Radio } from "@vkontakte/vkui";
import { useTheme } from "../context/ThemeContext";

export default function ThemePanel({ id }) {
  const { theme, setTheme, accent, setAccent } = useTheme();

  return (
    <Panel id={id}>
      <Group>
        <Div><b>Основная тема</b></Div>

        <Radio
          name="theme"
          checked={theme === "light"}
          onChange={() => setTheme("light")}
        >
          Светлая
        </Radio>

        <Radio
          name="theme"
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
          checked={accent === "orange"}
          onChange={() => setAccent("orange")}
        >
          Оранжевый
        </Radio>

        <Radio
          name="accent"
          checked={accent === "purple"}
          onChange={() => setAccent("purple")}
        >
          Фиолетовый
        </Radio>
      </Group>
    </Panel>
  );
}
