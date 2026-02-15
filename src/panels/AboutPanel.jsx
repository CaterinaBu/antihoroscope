import { Panel, Div } from "@vkontakte/vkui";
import Header from "../layout/Header";

export default function AboutPanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel
}) {
  return (
    <Panel id={id}>

      <Header
        title="О нас"
        contextOpened={contextOpened}
        setContextOpened={setContextOpened}
        switchPanel={switchPanel}
        handleFree={() => handleFree(addGeneration)}
      />

      <Div>
        Раздел в разработке. Спасибо, что с нами!
      </Div>
    </Panel>
  );
}
