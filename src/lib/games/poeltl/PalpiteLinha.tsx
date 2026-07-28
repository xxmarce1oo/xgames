"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  IconArrowDown,
  IconArrowUp,
  IconBallFootball,
  IconCake,
  IconFlag,
  IconHash,
  IconShield,
  IconShoe,
  type Icon,
} from "@tabler/icons-react";
import type { ChaveAtributo, EstadoTile, Feedback } from "./types";

const ICONES: Record<ChaveAtributo, Icon> = {
  nacao: IconFlag,
  posicao: IconShield,
  pe: IconShoe,
  idade: IconCake,
  numero: IconHash,
  clube: IconBallFootball,
};

const CORES: Record<string, string> = {
  verde: "bg-acerto border-acerto-borda text-texto",
  amarelo: "bg-perto border-perto-borda text-fundo",
  errado: "bg-erro border-erro-borda text-texto",
  neutro: "bg-vazio border-borda border-dashed text-texto-fraco",
};

const LEGENDA: Record<string, string> = {
  verde: "correto",
  amarelo: "parcial",
  errado: "incorreto",
  neutro: "sem dado",
};

function estiloDe(estado: EstadoTile): string {
  return CORES[estado] ?? CORES.errado;
}

function legendaDe(estado: EstadoTile): string {
  return LEGENDA[estado] ?? LEGENDA.errado;
}

export function PalpiteLinha({
  feedback,
  animar,
}: {
  feedback: Feedback;
  animar: boolean;
}) {
  const semMovimento = useReducedMotion();
  const revelar = animar && !semMovimento;

  return (
    <li className="rounded-card border border-borda bg-superficie p-2.5">
      <div className="mb-2 flex items-center gap-2.5 px-0.5">
        {feedback.palpite.foto_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={feedback.palpite.foto_url}
            alt=""
            className="h-8 w-8 shrink-0 rounded-full border border-borda bg-superficie-alta object-cover"
          />
        ) : (
          <span className="h-8 w-8 shrink-0 rounded-full border border-borda bg-superficie-alta" />
        )}
        <p className="min-w-0 flex-1 truncate font-display text-base font-bold tracking-tight text-texto">
          {feedback.palpite.nome}
        </p>
        {feedback.correto ? (
          <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-acento">
            acertou
          </span>
        ) : null}
      </div>

      <ul className="grid grid-cols-6 gap-1">
        {feedback.atributos.map((atributo, indice) => {
          const Icone = ICONES[atributo.chave];
          const Seta = atributo.seta === "up" ? IconArrowUp : IconArrowDown;

          return (
            <motion.li
              key={atributo.chave}
              initial={revelar ? { rotateX: -90, opacity: 0 } : false}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ delay: indice * 0.06, duration: 0.28, ease: "easeOut" }}
              aria-label={`${atributo.rotulo}: ${atributo.valorPalpite}, ${legendaDe(atributo.estado)}${
                atributo.seta ? `, alvo é ${atributo.seta === "up" ? "maior" : "menor"}` : ""
              }`}
              className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-tile border px-0.5 text-center ${estiloDe(atributo.estado)}`}
            >
              <Icone
                className="h-3.5 w-3.5 opacity-70"
                stroke={2}
                aria-hidden={true}
              />
              <span className="flex w-full items-center justify-center gap-px">
                <span className="min-w-0 truncate text-[10px] font-semibold leading-none sm:text-xs">
                  {atributo.valorPalpite}
                </span>
                {atributo.seta ? (
                  <Seta
                    className="h-3 w-3 shrink-0"
                    stroke={2.5}
                    aria-hidden={true}
                  />
                ) : null}
              </span>
            </motion.li>
          );
        })}
      </ul>
    </li>
  );
}
