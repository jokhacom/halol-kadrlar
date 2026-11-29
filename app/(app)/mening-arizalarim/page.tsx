"use client";
import { Suspense } from "react";
import Page from "@/components/pages/my-applications";

export default function Route() {
  return <Suspense><Page /></Suspense>;
}
