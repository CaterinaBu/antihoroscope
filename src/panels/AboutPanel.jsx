import { Panel, Div } from "@vkontakte/vkui";
import Header from "../layout/Header";

export default function AboutPanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel
}) {
  return (
    <Panel nav={nav}>

      <Header
        title="О нас"
        contextOpened={contextOpened}
        setContextOpened={setContextOpened}
        switchPanel={switchPanel}
      />

      <Div>
        Раздел в разработке. Спасибо, что с нами!
      </Div>
    </Panel>
  );
}
