import { Panel, Div } from "@vkontakte/vkui";

export default function AboutPanel({ id }) {
  return (
    <Panel id={id}>
      <Div>
        <h2>О нас</h2>
        <p>Раздел в разработке. Спасибо, что с нами!</p>
      </Div>
    </Panel>
  );
}
