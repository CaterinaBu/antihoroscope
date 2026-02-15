import { Panel, Div } from "@vkontakte/vkui";

export default function AboutPanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel
}) {
  return (
    <Panel id={id}>

      <Div>
        Раздел в разработке. Спасибо, что с нами!
      </Div>
    </Panel>
  );
}
