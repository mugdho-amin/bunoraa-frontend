"use client";

import * as React from "react";
import { Modal, type ModalProps } from "@/components/ui/Modal";

/** Phone-style sheet that stays at the bottom edge on every screen size. */
export function BottomSheet(props: Omit<ModalProps, "placement" | "maxWidth">) {
  return <Modal {...props} placement="sheet" />;
}
