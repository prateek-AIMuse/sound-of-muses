"use client";

import { useEffect } from "react";
import { initLanding } from "./landing-init";

export function LandingClient() {
  useEffect(() => initLanding(), []);
  return null;
}
