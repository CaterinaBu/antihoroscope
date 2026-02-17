import { Panel, Group, Div, Button, Title, Text } from "@vkontakte/vkui";

export default function ShopPanel({ id, onBuy }) {
  return (
    <Panel id={id}>
      <Group>
        <Div style={{ textAlign: "center" }}>
          <Title level="1" weight="2" style={{ marginBottom: 12 }}>
            Магазин
          </Title>

          <Text style={{ marginBottom: 20 }}>
            Купите дополнительные предсказания ✨
          </Text>

          <Div
            style={{
              padding: 20,
              borderRadius: 16,
              background: "var(--vkui--color_background_secondary)",
              marginBottom: 20
            }}
          >
            <Title level="2" weight="2" style={{ marginBottom: 8 }}>
              +10 предсказаний
            </Title>

            <Text style={{ marginBottom: 16 }}>
              49 ₽
            </Text>

            <Button
              stretched
              mode="primary"
              onClick={() => onBuy(10)}
            >
              Купить
            </Button>
          </Div>
        </Div>
      </Group>
    </Panel>
  );
}
