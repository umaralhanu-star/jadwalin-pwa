"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { SplashScreen } from "@/components/onboarding/SplashScreen";
import { IntroSlides } from "@/components/onboarding/IntroSlides";
import { LoginScreen, RegisterScreen } from "@/components/auth/AuthScreens";
import { AppShell } from "@/components/shell/AppShell";
import { BackNavigationManager, useBackHandler } from "@/lib/backNavigation";

export default function HomePage() {
  const { hydrated, screen, setScreen, markIntroSeen, completeSplash, language } =
    useApp();

  useBackHandler(screen === "register", () => setScreen("login"), 10);

  if (!hydrated) {
    return (
      <main className="fixed inset-0 mx-auto min-h-dvh w-full max-w-[430px] bg-[#0F766E] shadow-2xl" />
    );
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-[430px] bg-white dark:bg-[#09090B] shadow-2xl overflow-x-hidden relative">
      <BackNavigationManager
        exitHintText={
          language === "en"
            ? "Press back again to exit"
            : "Tekan kembali sekali lagi untuk keluar"
        }
      />
      <AnimatePresence mode="wait">
        {screen === "splash" && (
          <SplashScreen key="splash" onComplete={completeSplash} />
        )}

        {screen === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <IntroSlides
              onSkipToLogin={() => {
                markIntroSeen();
                setScreen("login");
              }}
              onStartRegister={() => {
                markIntroSeen();
                setScreen("register");
              }}
              onGoToLogin={() => {
                markIntroSeen();
                setScreen("login");
              }}
            />
          </motion.div>
        )}

        {screen === "login" && (
          <motion.div
            key="login"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22 }}
          >
            <LoginScreen />
          </motion.div>
        )}

        {screen === "register" && (
          <motion.div
            key="register"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22 }}
          >
            <RegisterScreen />
          </motion.div>
        )}

        {screen === "app" && (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <AppShell />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
