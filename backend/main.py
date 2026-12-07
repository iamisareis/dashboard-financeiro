import os

import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
from datetime import date
from decimal import Decimal
from typing import Literal
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")

app = FastAPI(title="Dashboard Financeiro API")

# Permite que o dashboard (Live Server) converse com a API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def conectar():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


@app.get("/")
def raiz():
    return {"mensagem": "API do Dashboard Financeiro no ar"}


@app.get("/categorias")
def listar_categorias():
    with conectar() as conexao:
        with conexao.cursor() as cursor:
            cursor.execute(
                "SELECT id, nome, tipo FROM categorias ORDER BY tipo, nome"
            )
            return cursor.fetchall()

class NovoLancamento(BaseModel):
    descricao: str = Field(min_length=1, max_length=100)
    valor: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    tipo: Literal["receita", "despesa"]
    categoria_id: int
    data: date | None = None


@app.post("/lancamentos", status_code=201)
def criar_lancamento(lanc: NovoLancamento):
    with conectar() as conexao:
        with conexao.cursor() as cursor:
            cursor.execute(
                "SELECT tipo FROM categorias WHERE id = %s", (lanc.categoria_id,)
            )
            categoria = cursor.fetchone()
            if categoria is None:
                raise HTTPException(404, "Categoria não encontrada")
            if categoria["tipo"] != lanc.tipo:
                raise HTTPException(400, "A categoria não é do mesmo tipo do lançamento")

            cursor.execute(
                """
                INSERT INTO lancamentos (descricao, valor, data, tipo, categoria_id)
                VALUES (%s, %s, COALESCE(%s, CURRENT_DATE), %s, %s)
                RETURNING id, descricao, valor, data, tipo, categoria_id
                """,
                (lanc.descricao, lanc.valor, lanc.data, lanc.tipo, lanc.categoria_id),
            )
            return cursor.fetchone()


@app.get("/lancamentos")
def listar_lancamentos():
    with conectar() as conexao:
        with conexao.cursor() as cursor:
            cursor.execute(
                """
                SELECT l.id, l.descricao, l.valor, l.data, l.tipo,
                       c.nome AS categoria
                FROM lancamentos l
                JOIN categorias c ON c.id = l.categoria_id
                ORDER BY l.data DESC, l.id DESC
                """
            )
            return cursor.fetchall()