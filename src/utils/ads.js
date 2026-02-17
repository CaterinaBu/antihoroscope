import bridge from "@vkontakte/vk-bridge";

let isInitialized = false;

export async function initBridge() {
  if (!isInitialized) {
    await bridge.send("VKWebAppInit");
    isInitialized = true;
  }
}

export async function showRewardedAd(onSuccess) {
  try {
    await initBridge();

    const result = await bridge.send("VKWebAppShowNativeAds", {
      ad_format: "reward"
    });

    if (result.result) {
      console.log("Реклама просмотрена");
      onSuccess?.();
    } else {
      console.log("Реклама не просмотрена");
    }
  } catch (error) {
    console.error("Ошибка показа рекламы:", error);
  }
}
