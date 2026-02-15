return (
  <AdaptivityProvider>
    <AppRoot
      appearance={theme === "dark" ? "dark" : "light"}
      modal={modal}
    >
      <div className={`app ${theme} ${accent}`}>
        <View activePanel={activePanel}>
          <HomePanel
            id="home"
            contextOpened={contextOpened}
            setContextOpened={setContextOpened}
            switchPanel={switchPanel}
            generateHome={generateHome}
            available={available}
          />

          <ZodiacPanel
            id="zodiac"
            contextOpened={contextOpened}
            setContextOpened={setContextOpened}
            switchPanel={switchPanel}
            selectedSign={selectedSign}
            setSelectedSign={setSelectedSign}
            generateZodiac={generateZodiac}
            available={available}
          />

          <AdultPanel
            id="adult"
            contextOpened={contextOpened}
            setContextOpened={setContextOpened}
            switchPanel={switchPanel}
            generateAdult={generateAdult}
            available={available}
          />

          <ThemePanel
            id="theme"
            contextOpened={contextOpened}
            setContextOpened={setContextOpened}
            switchPanel={switchPanel}
            theme={theme}
            setTheme={setTheme}
            accent={accent}
            setAccent={setAccent}
          />

          <AboutPanel
            id="about"
            contextOpened={contextOpened}
            setContextOpened={setContextOpened}
            switchPanel={switchPanel}
          />
        </View>
      </div>
    </AppRoot>
  </AdaptivityProvider>
);
