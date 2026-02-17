import { Panel, Group, Div, Button, Title, Text } from "@vkontakte/vkui";

export default function ShopPanel({ id, onBuy }) {
  return (
    <Panel id={id}>
      <Group>
        <Div style={{ textAlign: "center" }}>
          <Title level="1" weight="2" style={{ marginBottom: 12 }}>
            Магазин
          </Title>

          <Text style={{ marginBottom: 24 }}>
            Купите дополнительные предсказания ✨
          </Text>

          {/* 5 за 1 голос */}
          <Div style={cardStyle}>
            <Title level="2" weight="2">5 генераций</Title>
            <Text style={{ marginBottom: 16 }}>1 голос</Text>
            <Button stretched mode="primary" onClick={() => onBuy(5, 1)}>
              Купить
            </Button>
          </Div>

          {/* 20 за 3 голоса */}
          <Div style={cardStyle}>
            <Title level="2" weight="2">20 генераций</Title>
            <Text style={{ marginBottom: 16 }}>3 голоса</Text>
            <Button stretched mode="primary" onClick={() => onBuy(20, 3)}>
              Купить
            </Button>
          </Div>

          {/* 50 за 5 голосов */}
          <Div style={cardStyle}>
            <Title level="2" weight="2">50 генераций</Title>
            <Text style={{ marginBottom: 16 }}>5 голосов</Text>
            <Button stretched mode="primary" onClick={() => onBuy(50, 5)}>
              Купить
            </Button>
          </Div>

        </Div>
      </Group>
    </Panel>
  );
}

const cardStyle = {
  padding: 20,
  borderRadius: 16,
  background: "var(--vkui--color_background_secondary)",
  marginBottom: 20
};
