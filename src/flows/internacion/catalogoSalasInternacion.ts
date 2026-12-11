export type SalaInternacion = {
  numero: string;
  tipo: "Terapia intensiva" | "Recuperación" | "Sala VIP" | "Sala compartida" | "Habitación individual";
  camas: string[];
};

export const salasInternacion: SalaInternacion[] = [
  { numero: "UCI", tipo: "Terapia intensiva", camas: ["A", "B", "C"] },
  { numero: "Recuperación", tipo: "Recuperación", camas: ["A", "B"] },
  ...[101, 102, 103].map((numero) => ({ numero: String(numero), tipo: "Sala VIP" as const, camas: ["A"] })),
  ...[105, 106, 107, 108, 109, 110].map((numero) => ({ numero: String(numero), tipo: "Sala compartida" as const, camas: ["A", "B"] })),
  ...[111, 112, 113].map((numero) => ({ numero: String(numero), tipo: "Habitación individual" as const, camas: ["A"] })),
];
