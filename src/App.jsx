import { useEffect, useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View,
  ActionSheet,
  ActionSheetItem,
  ConfigProvider,
  ModalRoot
} from "@vkontakte/vkui";

import bridge from "@vkontakte/vk-bridge";
import { showRewardedAd } from "./utils/ads";

import AppHeader from "./components/AppHeader";
import PredictionModal from "./components/PredictionModal";

import HomePanel from "./panels/HomePanel";
import ZodiacPanel from "./panels/ZodiacPanel";
import AdultPanel from "./panels/AdultPanel";
import ThemePanel from "./panels/ThemePanel";
import AboutPanel from "./panels/AboutPanel";
import ShopPanel from "./panels/ShopPanel";

import { useTheme } from "./context/ThemeContext";
import { useFreeGeneration } from "./hooks/useFreeGeneration";
import { usePredictions } from "./hooks/usePredictions";

export default function App() {
  const APP_ID = 54305603;

  const [activePanel, setActivePanel] = useState("home");
  const [menuOpened, setMenuOpened] = useState(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState(false);

  useEffect(() => {
  bridge.send("VKWebAppInit");
}, []);
  
  const { theme, accent } = useTheme();

  const {
    available,
    decreaseGeneration,
    addGeneration,
    addGenerations,
    claimDailyFree,
    canClaimFree,
    timeLeft
  } = useFreeGeneration();

  const {
    activeModal,
    currentMessage,
    closeModal,
    isAdMode,
    generateHome,
    generateZodiac,
    generateAdult
  } = usePredictions(available, decreaseGeneration);

  const handleBuy = async (amount, price) => {
    try {
      await bridge.send("VKWebAppOpenPayForm", {
        app_id: APP_ID,
        action: "pay-to-service",
        params: {
          amount: price,
          description: `${amount} предсказаний`
        }
      });

      addGenerations(amount);
      setPurchaseSuccess(true);

      setTimeout(() => {
        setPurchaseSuccess(false);
        setActivePanel("home");
      }, 2000);
    } catch (error) {
      console.log("Оплата отменена или ошибка:", error);
    }
  };

  const handleShowAd = async () => {
    await showRewardedAd(() => {
      addGeneration();
      closeModal();
    });
  };

  const handleAgain = () => {
    if (activePanel === "home") generateHome();
    if (activePanel === "zodiac") generateZodiac();
    if (activePanel === "adult") generateAdult();
  };

  const openPanel = (panel) => {
    setActivePanel(panel);
    setMenuOpened(false);
  };

  return (
    <ConfigProvider appearance={theme} accent={accent}>
      <AdaptivityProvider>
        <AppRoot>
          <ModalRoot activeModal={activeModal}>
            <PredictionModal
              id="message"
              message={currentMessage}
              onClose={closeModal}
              onAgain={handleAgain}
              noGenerations={isAdMode}
              onAd={handleShowAd}
              onShop={() => {
                setActivePanel("shop");
                closeModal();
              }}
            />
          </ModalRoot>

          <AppHeader
            onMenuClick={() => {
              closeModal();
              setMenuOpened(true);
            }}
            available={available}
            onFreeClick={claimDailyFree}
            canClaimFree={canClaimFree}
            timeLeft={timeLeft}
          />

          <div className="top-generation-counter">
            <span>Доступно: {available}</span>

            <button
              className="free-generation-button"
              disabled={!canClaimFree}
              onClick={claimDailyFree}
            >
              {canClaimFree ? "Бесплатно" : timeLeft}
            </button>
          </div>

          {purchaseSuccess && (
            <div className="purchase-toast">
              🎉 Покупка успешна!
            </div>
          )}

          {menuOpened && (
            <ActionSheet onClose={() => setMenuOpened(false)}>
              <ActionSheetItem onClick={() => openPanel("home")}>
                Главная
              </ActionSheetItem>

              <ActionSheetItem onClick={() => openPanel("zodiac")}>
                По знакам зодиака
              </ActionSheetItem>

              <ActionSheetItem onClick={() => openPanel("adult")}>
                18+
              </ActionSheetItem>

              <ActionSheetItem onClick={() => openPanel("shop")}>
                Магазин
              </ActionSheetItem>

              <ActionSheetItem onClick={() => openPanel("theme")}>
                Тема
              </ActionSheetItem>

              <ActionSheetItem onClick={() => openPanel("about")}>
                О нас
              </ActionSheetItem>
            </ActionSheet>
          )}

          <View activePanel={activePanel}>
            <HomePanel
              id="home"
              generate={generateHome}
              available={available}
            />

            <ZodiacPanel
              id="zodiac"
              generate={generateZodiac}
              available={available}
            />

            <AdultPanel
              id="adult"
              generate={generateAdult}
              available={available}
            />

            <ShopPanel id="shop" onBuy={handleBuy} />

            <ThemePanel id="theme" />

            <AboutPanel id="about" />
          </View>
        </AppRoot>
      </AdaptivityProvider>
    </ConfigProvider>
  );
}
