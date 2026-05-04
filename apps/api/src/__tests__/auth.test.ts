import request from "supertest";
import app from "../app";

// ─── Mock Prisma ──────────────────────────────────────────────────────────────
jest.mock("../lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));

import { prisma } from "../lib/prisma";

const mockFindUnique = prisma.user.findUnique as jest.Mock;
const mockCreate = prisma.user.create as jest.Mock;

const baseUser = {
  id: "user-1",
  nome: "Teste Silva",
  email: "teste@example.com",
  tipo: "COMPRADOR",
  avatar: null,
  creci: null,
  creciVerified: false,
};

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── POST /api/auth/register ──────────────────────────────────────────────────
describe("POST /api/auth/register", () => {
  const validBody = {
    nome: "Teste Silva",
    email: "teste@example.com",
    senha: "senha123",
    tipo: "COMPRADOR",
  };

  it("201 — cria usuário e retorna token", async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue(baseUser);

    const res = await request(app).post("/api/auth/register").send(validBody);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("token");
    expect(res.body.user).toMatchObject({ email: validBody.email, tipo: validBody.tipo });
  });

  it("409 — e-mail já cadastrado", async () => {
    mockFindUnique.mockResolvedValue(baseUser);

    const res = await request(app).post("/api/auth/register").send(validBody);

    expect(res.status).toBe(409);
    expect(res.body).toHaveProperty("error", "E-mail já cadastrado");
  });

  it("400 — e-mail inválido", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validBody, email: "nao-e-email" });

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it("400 — senha menor que 6 caracteres", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validBody, senha: "123" });

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it("400 — tipo inválido", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validBody, tipo: "INVALIDO" });

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it("400 — nome ausente", async () => {
    const { nome: _, ...semNome } = validBody;
    const res = await request(app).post("/api/auth/register").send(semNome);

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
describe("POST /api/auth/login", () => {
  const validLogin = { email: "teste@example.com", senha: "senha123" };

  it("200 — login bem-sucedido retorna token", async () => {
    const bcrypt = require("bcryptjs");
    const senhaHash = await bcrypt.hash("senha123", 12);
    mockFindUnique.mockResolvedValue({ ...baseUser, senha: senhaHash });

    const res = await request(app).post("/api/auth/login").send(validLogin);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
    expect(res.body.user).toMatchObject({ email: validLogin.email });
  });

  it("401 — usuário não encontrado", async () => {
    mockFindUnique.mockResolvedValue(null);

    const res = await request(app).post("/api/auth/login").send(validLogin);

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty("error", "Credenciais inválidas");
  });

  it("401 — senha incorreta", async () => {
    const bcrypt = require("bcryptjs");
    const senhaHash = await bcrypt.hash("outrasenha", 12);
    mockFindUnique.mockResolvedValue({ ...baseUser, senha: senhaHash });

    const res = await request(app).post("/api/auth/login").send(validLogin);

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty("error", "Credenciais inválidas");
  });

  it("400 — e-mail inválido", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nao-email", senha: "senha123" });

    expect(res.status).toBe(400);
  });

  it("400 — senha ausente", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "teste@example.com" });

    expect(res.status).toBe(400);
  });
});

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
describe("GET /api/auth/me", () => {
  it("401 — sem token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("401 — token inválido", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer token-invalido");
    expect(res.status).toBe(401);
  });

  it("200 — retorna dados do usuário autenticado", async () => {
    const jwt = require("jsonwebtoken");
    const token = jwt.sign(
      { userId: "user-1", email: "teste@example.com", tipo: "COMPRADOR" },
      process.env.JWT_SECRET || "meuimob-secret-dev",
      { expiresIn: "1h" }
    );

    mockFindUnique.mockResolvedValue({
      ...baseUser,
      bio: null,
      telefone: null,
      cidade: null,
      estado: null,
      createdAt: new Date(),
    });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("email", "teste@example.com");
  });
});

// ─── GET /health ──────────────────────────────────────────────────────────────
describe("GET /health", () => {
  it("200 — retorna status ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("status", "ok");
  });
});
