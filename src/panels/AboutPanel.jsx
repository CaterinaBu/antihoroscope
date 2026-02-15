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
  title="Антигороскоп"
  contextOpened={contextOpened}
  setContextOpened={setContextOpened}
  switchPanel={switchPanel}
  available={available}

        timeLeft={timeLeft}
  handleFree={() => handleFree(addGeneration)}
  formatTime={formatTime}
/>


      <Div>
        Раздел в разработке. Спасибо, что с нами!
      </Div>
    </Panel>
  );
}
