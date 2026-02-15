import { Panel, Div } from "@vkontakte/vkui";
import AppHeader from "../components/AppHeader";

export default function AboutPanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel
}) {
  return (
    <Panel id={id}>

      <AppHeader
        title="Антигороскоп"
        available={available}
        onFreeClick={onFreeClick}
        timeLeft={timeLeft}
      />

      <Div>
        Раздел в разработке. Спасибо, что с нами!
      </Div>
    </Panel>
  );
}
