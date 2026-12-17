const SAMPLE_OID = "afe000000000000000000003";
const SAMPLE_OID_2 = "afe000000000000000000004";
const SAMPLE_OID_3 = "afe000000000000000000005";

const oidSchema = { type: "string", pattern: "^[0-9a-fA-F]{24}$" };

function jsonBody(schema, example, required = true) {
  return {
    required,
    content: {
      "application/json": {
        schema,
        example,
      },
    },
  };
}

function multipartBody(properties, requiredFields = []) {
  return {
    required: true,
    content: {
      "multipart/form-data": {
        schema: {
          type: "object",
          ...(requiredFields.length ? { required: requiredFields } : {}),
          properties,
        },
      },
    },
  };
}

function pathParam(name, description, example, extraSchema = {}) {
  return {
    name,
    in: "path",
    required: true,
    description,
    schema: { type: "string", ...extraSchema },
    example,
  };
}

function queryParam(name, description, schema, example, required = false) {
  const param = {
    name,
    in: "query",
    required,
    description,
    schema,
  };
  if (example !== undefined) {
    param.example = example;
  }
  return param;
}

const paginationQueryParams = (defaultLimit = 10) => [
  queryParam(
    "page",
    "Numéro de page",
    { type: "integer", minimum: 1, default: 1 },
    1,
  ),
  queryParam(
    "limit",
    "Nombre d'éléments par page",
    { type: "integer", minimum: 1, maximum: 50, default: defaultLimit },
    defaultLimit,
  ),
];

export const PUBLIC_OPERATIONS = new Set([
  "GET /",
  "GET /api/health",
  "POST /api/auth/register",
  "POST /api/auth/verify-email",
  "POST /api/auth/resend-verification",
  "POST /api/auth/login",
  "POST /api/auth/mfa/verify",
  "POST /api/auth/mfa/resend",
  "POST /api/auth/forgot-password",
  "POST /api/auth/reset-password",
  "POST /api/auth/refresh",
  "POST /api/auth/logout",
  "GET /api/airports",
  "GET /api/airports/{airportId}",
  "GET /api/airports/{airportId}/map",
  "GET /api/airports/{airportId}/storage-locations",
  "GET /api/airports/{airportId}/zones",
  "GET /api/airports/{airportId}/zones/{zoneId}",
  "GET /api/locations/search",
  "GET /api/flights/search",
  "GET /api/flights/{flightNumber}",
  "GET /api/public/overview",
  "GET /api/public/items",
  "GET /api/public/items/{id}",
]);

export const specs = {
  // --- AUTH ---
  "POST /api/auth/register": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["name", "email", "password", "phone"],
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100 },
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 8, maxLength: 128 },
          phone: { type: "string", minLength: 6, maxLength: 20 },
        },
      },
      {
        name: "Arij Guizani",
        email: "nom@exemple.com",
        password: "Password123!",
        phone: "+21620123456",
      },
    ),
  },
  "POST /api/auth/verify-email": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["email", "code"],
        properties: {
          email: { type: "string", format: "email" },
          code: { type: "string", minLength: 6, maxLength: 6 },
        },
      },
      {
        email: "nom@exemple.com",
        code: "123456",
      },
    ),
  },
  "POST /api/auth/resend-verification": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["email"],
        properties: {
          email: { type: "string", format: "email" },
        },
      },
      {
        email: "nom@exemple.com",
      },
    ),
  },
  "POST /api/auth/login": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" },
        },
      },
      {
        email: "nom@exemple.com",
        password: "Password123!",
      },
    ),
  },
  "POST /api/auth/mfa/verify": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["challengeId", "code"],
        properties: {
          challengeId: { type: "string" },
          code: { type: "string", minLength: 6, maxLength: 6 },
        },
      },
      {
        challengeId: "mfa_challenge_01",
        code: "654321",
      },
    ),
  },
  "POST /api/auth/mfa/resend": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["challengeId"],
        properties: {
          challengeId: { type: "string" },
        },
      },
      {
        challengeId: "mfa_challenge_01",
      },
    ),
  },
  "POST /api/auth/forgot-password": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["email"],
        properties: {
          email: { type: "string", format: "email" },
        },
      },
      {
        email: "nom@exemple.com",
      },
    ),
  },
  "POST /api/auth/reset-password": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["token", "newPassword"],
        properties: {
          token: { type: "string" },
          newPassword: { type: "string", minLength: 8, maxLength: 128 },
        },
      },
      {
        token: "reset_token_sample_123456",
        newPassword: "NewPassword123!",
      },
    ),
  },
  "POST /api/auth/refresh": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["refreshToken"],
        properties: {
          refreshToken: { type: "string" },
        },
      },
      {
        refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.sample.refresh",
      },
    ),
  },
  "POST /api/auth/logout": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["refreshToken"],
        properties: {
          refreshToken: { type: "string" },
        },
      },
      {
        refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.sample.refresh",
      },
    ),
  },

  // --- USERS ---
  "PATCH /api/users/me": {
    requestBody: jsonBody(
      {
        type: "object",
        minProperties: 1,
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100 },
          fullName: { type: "string", minLength: 2, maxLength: 100 },
          phone: { type: "string", minLength: 6, maxLength: 20 },
          email: { type: "string", format: "email" },
        },
      },
      {
        fullName: "Arij Guizani",
        phone: "+21620123456",
      },
    ),
  },
  "GET /api/users/me/declarations": {
    params: [
      queryParam(
        "type",
        "Type de déclaration",
        { type: "string", enum: ["lost", "found", "all"], default: "all" },
        "all",
      ),
      queryParam(
        "status",
        "Statut de la déclaration",
        { type: "string" },
        "open",
      ),
      ...paginationQueryParams(10),
    ],
  },
  "GET /api/users/me/history": {
    params: [
      ...paginationQueryParams(10),
      queryParam(
        "type",
        "Type d'événement",
        {
          type: "string",
          enum: ["declaration", "match", "claim", "all"],
          default: "all",
        },
        "all",
      ),
    ],
  },

  // --- DECLARATIONS ---
  "POST /api/declarations": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["type", "item", "lostAt"],
        properties: {
          type: { type: "string", enum: ["lost", "found"] },
          item: {
            type: "object",
            required: ["category", "description"],
            properties: {
              category: { type: "string" },
              description: { type: "string", minLength: 5, maxLength: 1000 },
              brand: { type: "string" },
              colors: { type: "array", items: { type: "string" } },
              distinctiveFeatures: { type: "array", items: { type: "string" } },
            },
          },
          location: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          foundLocation: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          flightNumber: {
            type: "string",
            pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
          },
          lostAt: { type: "string", format: "date-time" },
          foundAt: { type: "string", format: "date-time" },
          storageLocation: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: ["locker", "office", "other"],
                default: "other",
              },
              code: { type: "string" },
            },
          },
        },
      },
      {
        type: "lost",
        item: {
          category: "Bagages & Sacs",
          description:
            "Valise rigide noire Samsonite 4 roues avec ruban rouge sur la poignée",
          brand: "Samsonite",
          colors: ["Noir", "Rouge"],
          distinctiveFeatures: [
            "Ruban rouge sur la poignée",
            "Étiquette verte",
          ],
        },
        location: {
          airportId: SAMPLE_OID,
          terminal: "Terminal 1",
          zone: "Porte 14",
        },
        flightNumber: "TU720",
        lostAt: "2026-11-20T10:30:00.000Z",
      },
    ),
  },
  "GET /api/declarations/{id}": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
  },
  "PATCH /api/declarations/{id}": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        minProperties: 1,
        properties: {
          item: {
            type: "object",
            properties: {
              description: { type: "string", minLength: 5, maxLength: 1000 },
              brand: { type: "string" },
              colors: { type: "array", items: { type: "string" } },
              distinctiveFeatures: { type: "array", items: { type: "string" } },
            },
          },
          location: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          foundLocation: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          flightNumber: {
            type: "string",
            pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
          },
          lostAt: { type: "string", format: "date-time" },
          foundAt: { type: "string", format: "date-time" },
          storageLocation: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["locker", "office", "other"] },
              code: { type: "string" },
            },
          },
        },
      },
      {
        item: {
          description: "Valise rigide noire Samsonite 4 roues avec ruban bleu",
          brand: "Samsonite",
          colors: ["Noir", "Bleu"],
          distinctiveFeatures: ["Ruban bleu sur poignée"],
        },
        flightNumber: "TU720",
      },
    ),
  },
  "DELETE /api/declarations/{id}": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "PATCH /api/declarations/{id}/status": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["status"],
        properties: {
          status: {
            type: "string",
            enum: [
              "open",
              "matching",
              "resolved",
              "closed",
              "reported",
              "stored",
              "claimed",
              "returned",
              "cancelled",
            ],
          },
          comment: { type: "string", maxLength: 500 },
        },
      },
      {
        status: "cancelled",
        comment: "Objet retrouvé par le propriétaire à l'embarquement.",
      },
    ),
  },
  "POST /api/declarations/{id}/recover": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "GET /api/declarations/{id}/matches": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
  },
  "POST /api/declarations/{id}/location-predictions": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["signals"],
        properties: {
          signals: {
            type: "object",
            properties: {
              lastSeenAt: { type: "string", format: "date-time" },
              lastSeenZone: { type: "string" },
              route: { type: "array", items: { type: "string" } },
              answers: { type: "object" },
            },
          },
          historyWindowDays: {
            type: "integer",
            minimum: 1,
            maximum: 365,
            default: 90,
          },
        },
      },
      {
        signals: {
          lastSeenAt: "2026-11-20T10:15:00.000Z",
          lastSeenZone: "Porte 14",
          route: ["CHECKIN", "SECURITY", "GATE"],
          answers: { nearDutyFree: true },
        },
        historyWindowDays: 90,
      },
    ),
  },
  "GET /api/declarations/{id}/location-predictions": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
  },
  "POST /api/declarations/{id}/location-predictions/{predictionId}/feedback": {
    params: [
      pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema),
      pathParam("predictionId", "ID de la prédiction", SAMPLE_OID_2, oidSchema),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["actualZoneId"],
        properties: {
          actualZoneId: { type: "string" },
          feedback: { type: "string" },
          comment: { type: "string" },
        },
      },
      {
        actualZoneId: SAMPLE_OID_3,
        feedback: "confirmed",
        comment: "Objet retrouvé près du contrôle de sûreté.",
      },
    ),
  },
  "POST /api/declarations/{id}/matches/premium-recalculate": {
    params: [pathParam("id", "ID de la déclaration", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["predictionId"],
        properties: {
          predictionId: oidSchema,
          zoneWeight: { type: "number", minimum: 0, maximum: 1, default: 0.35 },
          includeExplanation: { type: "boolean", default: true },
        },
      },
      {
        predictionId: SAMPLE_OID_2,
        zoneWeight: 0.35,
        includeExplanation: true,
      },
    ),
  },

  // --- NOTIFICATIONS ---
  "GET /api/notifications": {
    params: [
      ...paginationQueryParams(10),
      queryParam(
        "unreadOnly",
        "Filtrer uniquement les notifications non lues",
        { type: "boolean" },
        false,
      ),
    ],
  },
  "PATCH /api/notifications/read-all": {
    requestBody: null,
  },
  "PATCH /api/notifications/{id}/read": {
    params: [pathParam("id", "ID de la notification", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },

  // --- SEARCH ---
  "GET /api/search/declarations/export": {
    params: [
      queryParam(
        "type",
        "Type de déclaration",
        {
          type: "string",
          enum: ["lost", "found", "LOST", "FOUND", "all", "ALL"],
        },
        "all",
      ),
      queryParam(
        "airportId",
        "ID ou code IATA de l'aéroport",
        { type: "string", maxLength: 100 },
        "TUN",
      ),
      queryParam("zoneId", "ID de zone", { type: "string", maxLength: 100 }),
      queryParam(
        "category",
        "Catégorie d'objet",
        { type: "string", maxLength: 100 },
        "Bagages & Sacs",
      ),
      queryParam("color", "Couleur", { type: "string", maxLength: 50 }, "Noir"),
      queryParam(
        "brand",
        "Marque",
        { type: "string", maxLength: 100 },
        "Samsonite",
      ),
      queryParam("status", "Statut", { type: "string", maxLength: 50 }, "open"),
      queryParam(
        "flightNumber",
        "Numéro de vol",
        { type: "string", pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$" },
        "TU720",
      ),
      queryParam("flightDate", "Date du vol (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("dateFrom", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("dateTo", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam(
        "q",
        "Mots-clés (min 2 caractères)",
        { type: "string", minLength: 2, maxLength: 100 },
        "valise",
      ),
      ...paginationQueryParams(10),
      queryParam(
        "sort",
        "Tri",
        {
          type: "string",
          enum: ["-createdAt", "createdAt", "-date", "date", "relevance"],
          default: "-createdAt",
        },
        "-createdAt",
      ),
      queryParam("cursor", "Curseur de pagination", { type: "string" }),
    ],
  },
  "GET /api/search/declarations": {
    params: [
      queryParam(
        "type",
        "Type de déclaration",
        {
          type: "string",
          enum: ["lost", "found", "LOST", "FOUND", "all", "ALL"],
        },
        "all",
      ),
      queryParam(
        "airportId",
        "ID ou code IATA de l'aéroport",
        { type: "string", maxLength: 100 },
        "TUN",
      ),
      queryParam("zoneId", "ID de zone", { type: "string", maxLength: 100 }),
      queryParam(
        "category",
        "Catégorie d'objet",
        { type: "string", maxLength: 100 },
        "Bagages & Sacs",
      ),
      queryParam("color", "Couleur", { type: "string", maxLength: 50 }, "Noir"),
      queryParam(
        "brand",
        "Marque",
        { type: "string", maxLength: 100 },
        "Samsonite",
      ),
      queryParam("status", "Statut", { type: "string", maxLength: 50 }, "open"),
      queryParam(
        "flightNumber",
        "Numéro de vol",
        { type: "string", pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$" },
        "TU720",
      ),
      queryParam("flightDate", "Date du vol (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("dateFrom", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("dateTo", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam(
        "q",
        "Mots-clés (min 2 caractères)",
        { type: "string", minLength: 2, maxLength: 100 },
        "valise",
      ),
      ...paginationQueryParams(10),
      queryParam(
        "sort",
        "Tri",
        {
          type: "string",
          enum: ["-createdAt", "createdAt", "-date", "date", "relevance"],
          default: "-createdAt",
        },
        "-createdAt",
      ),
      queryParam("cursor", "Curseur de pagination", { type: "string" }),
    ],
  },
  "POST /api/search/advanced": {
    requestBody: jsonBody(
      {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: ["lost", "found", "LOST", "FOUND", "all", "ALL"],
          },
          airportId: { type: "string", maxLength: 100 },
          zoneId: { type: "string", maxLength: 100 },
          zoneIds: { type: "array", items: { type: "string" }, maxItems: 20 },
          category: { type: "string", maxLength: 100 },
          categories: {
            type: "array",
            items: { type: "string" },
            maxItems: 20,
          },
          color: { type: "string", maxLength: 50 },
          colors: { type: "array", items: { type: "string" }, maxItems: 20 },
          brand: { type: "string", maxLength: 100 },
          brands: { type: "array", items: { type: "string" }, maxItems: 20 },
          status: { type: "string", maxLength: 50 },
          flightNumber: {
            type: "string",
            pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
          },
          flightDate: { type: "string", format: "date-time" },
          dateFrom: { type: "string", format: "date-time" },
          dateTo: { type: "string", format: "date-time" },
          q: { type: "string", minLength: 2, maxLength: 100 },
          page: { type: "integer", minimum: 1, default: 1 },
          limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
          sort: {
            type: "string",
            enum: ["-createdAt", "createdAt", "-date", "date", "relevance"],
            default: "-createdAt",
          },
          cursor: { type: "string" },
        },
      },
      {
        type: "found",
        airportId: "TUN",
        categories: ["Bagages & Sacs", "Électronique"],
        colors: ["Noir"],
        q: "valise",
        page: 1,
        limit: 10,
        sort: "-createdAt",
      },
    ),
  },
  "GET /api/search/facets": {
    params: [
      queryParam(
        "type",
        "Type de déclaration",
        {
          type: "string",
          enum: ["lost", "found", "LOST", "FOUND", "all", "ALL"],
        },
        "all",
      ),
      queryParam(
        "airportId",
        "ID ou code IATA de l'aéroport",
        { type: "string", maxLength: 100 },
        "TUN",
      ),
      queryParam("zoneId", "ID de zone", { type: "string", maxLength: 100 }),
      queryParam("category", "Catégorie", { type: "string", maxLength: 100 }),
      queryParam("color", "Couleur", { type: "string", maxLength: 50 }),
      queryParam("brand", "Marque", { type: "string", maxLength: 100 }),
      queryParam("status", "Statut", { type: "string", maxLength: 50 }),
      queryParam("flightNumber", "Numéro de vol", {
        type: "string",
        pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
      }),
      queryParam("flightDate", "Date du vol (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("dateFrom", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("dateTo", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam(
        "q",
        "Mots-clés (min 2 caractères)",
        { type: "string", minLength: 2, maxLength: 100 },
        "valise",
      ),
    ],
  },
  "GET /api/search/suggestions": {
    params: [
      queryParam(
        "q",
        "Préfixe ou mots-clés",
        { type: "string", maxLength: 100 },
        "val",
      ),
    ],
  },
  "GET /api/search/matches": {
    params: [
      queryParam(
        "declarationId",
        "ObjectId de la déclaration (24 hex)",
        oidSchema,
        SAMPLE_OID,
        true,
      ),
      ...paginationQueryParams(10),
    ],
  },
  "GET /api/search/similar/{declarationId}": {
    params: [
      pathParam("declarationId", "ID de la déclaration", SAMPLE_OID, oidSchema),
      ...paginationQueryParams(10),
    ],
  },
  "GET /api/search/nearby": {
    params: [
      queryParam(
        "lat",
        "Latitude (-90 à 90)",
        { type: "number", minimum: -90, maximum: 90 },
        36.851,
        true,
      ),
      queryParam(
        "lng",
        "Longitude (-180 à 180)",
        { type: "number", minimum: -180, maximum: 180 },
        10.2272,
        true,
      ),
      queryParam(
        "radius",
        "Rayon en mètres (1 à 5000)",
        { type: "number", minimum: 1, maximum: 5000, default: 500 },
        500,
      ),
      queryParam(
        "airportId",
        "ID ou code IATA de l'aéroport",
        { type: "string" },
        "TUN",
      ),
      queryParam("category", "Catégorie d'objet", { type: "string" }),
      queryParam(
        "type",
        "Type de déclaration",
        {
          type: "string",
          enum: ["lost", "found", "LOST", "FOUND", "all", "ALL"],
        },
        "all",
      ),
      ...paginationQueryParams(10),
    ],
  },
  "POST /api/search/natural-language": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["text"],
        properties: {
          text: { type: "string", minLength: 2, maxLength: 500 },
          language: { type: "string", enum: ["fr", "en"], default: "fr" },
          type: { type: "string", enum: ["lost", "found", "LOST", "FOUND"] },
          airportId: { type: "string", maxLength: 100 },
        },
      },
      {
        text: "J'ai égaré ma valise Samsonite noire au Terminal 1 de Tunis après le vol TU720",
        language: "fr",
        type: "lost",
        airportId: "TUN",
      },
    ),
  },
  "POST /api/search/voice": {
    requestBody: multipartBody(
      {
        audio: {
          type: "string",
          format: "binary",
          description: "Fichier audio (WAV, MP3, M4A, OGG, WebM, max 5 Mo)",
        },
        language: { type: "string", enum: ["fr", "en"], default: "fr" },
        airportId: { type: "string" },
      },
      ["audio"],
    ),
  },
  "POST /api/search/image": {
    requestBody: multipartBody(
      {
        image: {
          type: "string",
          format: "binary",
          description: "Photo de l'objet (JPEG, PNG, WebP, max 5 Mo)",
        },
        airportId: { type: "string" },
        type: { type: "string", enum: ["lost", "found"] },
      },
      ["image"],
    ),
  },

  // --- AIRPORTS & LOCATIONS ---
  "GET /api/airports": {
    params: [
      queryParam(
        "search",
        "Recherche par nom, code IATA ou ville",
        { type: "string", maxLength: 100 },
        "Tunis",
      ),
      queryParam(
        "country",
        "Nom du pays",
        { type: "string", maxLength: 100 },
        "Tunisie",
      ),
      ...paginationQueryParams(10),
    ],
  },
  "POST /api/airports": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["name", "code"],
        properties: {
          name: { type: "string", minLength: 2, maxLength: 150 },
          code: { type: "string", minLength: 3, maxLength: 3 },
          city: { type: "string", maxLength: 100, default: "" },
          country: { type: "string", maxLength: 100, default: "" },
          timezone: { type: "string", maxLength: 50, default: "UTC" },
          terminals: { type: "array", items: { type: "string" } },
          zones: { type: "array", items: { type: "string" } },
          isActive: { type: "boolean", default: true },
        },
      },
      {
        name: "Aéroport International de Tunis-Carthage",
        code: "TUN",
        city: "Tunis",
        country: "Tunisie",
        timezone: "Africa/Tunis",
        terminals: ["Terminal 1", "Terminal 2"],
        zones: ["Hall Départs", "Zone Embarquement", "Salle Bagages"],
        isActive: true,
      },
    ),
  },
  "GET /api/airports/{airportId}/map": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
    ],
  },
  "GET /api/airports/{airportId}/storage-locations": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
    ],
  },
  "GET /api/airports/{airportId}/activity": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
      queryParam(
        "from",
        "Date de début (ISO 8601)",
        { type: "string", format: "date-time" },
        "2026-11-01T00:00:00.000Z",
      ),
      queryParam(
        "to",
        "Date de fin (ISO 8601)",
        { type: "string", format: "date-time" },
        "2026-11-29T23:59:59.000Z",
      ),
      queryParam(
        "groupBy",
        "Critère de regroupement",
        { type: "string", enum: ["zone", "type"], default: "zone" },
        "zone",
      ),
    ],
  },
  "GET /api/airports/{airportId}/zones": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
      queryParam(
        "type",
        "Type de zone",
        {
          type: "string",
          enum: [
            "TERMINAL",
            "GATE",
            "BAGGAGE_CLAIM",
            "SECURITY",
            "CHECKIN",
            "SHOP",
            "OTHER",
          ],
        },
        "GATE",
      ),
      queryParam("parentZoneId", "ObjectId de la zone parente", oidSchema),
      ...paginationQueryParams(10),
    ],
  },
  "POST /api/airports/{airportId}/zones": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["name", "code", "type"],
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100 },
          code: { type: "string", minLength: 2, maxLength: 50 },
          type: {
            type: "string",
            enum: [
              "TERMINAL",
              "GATE",
              "BAGGAGE_CLAIM",
              "SECURITY",
              "CHECKIN",
              "SHOP",
              "OTHER",
            ],
          },
          parentZoneId: { ...oidSchema, nullable: true },
          location: {
            type: "object",
            required: ["coordinates"],
            properties: {
              type: {
                type: "string",
                enum: ["Point", "Polygon"],
                default: "Point",
              },
              coordinates: { type: "array", items: { type: "number" } },
            },
          },
          isActive: { type: "boolean", default: true },
        },
      },
      {
        name: "Porte 14",
        code: "GATE-14",
        type: "GATE",
        location: {
          type: "Point",
          coordinates: [10.2272, 36.851],
        },
        isActive: true,
      },
    ),
  },
  "GET /api/airports/{airportId}/zones/{zoneId}/declarations": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
      pathParam("zoneId", "ObjectId ou code de la zone", SAMPLE_OID),
      ...paginationQueryParams(10),
    ],
  },
  "GET /api/airports/{airportId}/zones/{zoneId}": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
      pathParam("zoneId", "ObjectId ou code de la zone", SAMPLE_OID),
    ],
  },
  "PATCH /api/airports/{airportId}/zones/{zoneId}": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
      pathParam("zoneId", "ObjectId ou code de la zone", SAMPLE_OID),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100 },
          code: { type: "string", minLength: 2, maxLength: 50 },
          type: {
            type: "string",
            enum: [
              "TERMINAL",
              "GATE",
              "BAGGAGE_CLAIM",
              "SECURITY",
              "CHECKIN",
              "SHOP",
              "OTHER",
            ],
          },
          parentZoneId: { ...oidSchema, nullable: true },
          location: {
            type: "object",
            required: ["coordinates"],
            properties: {
              type: { type: "string", enum: ["Point", "Polygon"] },
              coordinates: { type: "array", items: { type: "number" } },
            },
          },
          isActive: { type: "boolean" },
        },
      },
      {
        name: "Porte 14 - Embarquement International",
        isActive: true,
      },
    ),
  },
  "DELETE /api/airports/{airportId}/zones/{zoneId}": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
      pathParam("zoneId", "ObjectId ou code de la zone", SAMPLE_OID),
    ],
    requestBody: null,
  },
  "GET /api/airports/{airportId}": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
    ],
  },
  "PATCH /api/airports/{airportId}": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        properties: {
          name: { type: "string", minLength: 2, maxLength: 150 },
          city: { type: "string", maxLength: 100 },
          country: { type: "string", maxLength: 100 },
          timezone: { type: "string", maxLength: 50 },
          terminals: { type: "array", items: { type: "string" } },
          zones: { type: "array", items: { type: "string" } },
          isActive: { type: "boolean" },
        },
      },
      {
        name: "Aéroport International de Tunis-Carthage",
        terminals: ["Terminal 1", "Terminal 2"],
        isActive: true,
      },
    ),
  },
  "DELETE /api/airports/{airportId}": {
    params: [
      pathParam("airportId", "Code IATA ou ObjectId de l'aéroport", "TUN"),
    ],
    requestBody: null,
  },
  "GET /api/locations/search": {
    params: [
      queryParam(
        "q",
        "Mots-clés de recherche de lieu (min 2 caractères)",
        { type: "string", minLength: 2, maxLength: 60 },
        "Porte 14",
        true,
      ),
      queryParam(
        "airportId",
        "Code IATA ou ID de l'aéroport",
        { type: "string" },
        "TUN",
      ),
      queryParam(
        "limit",
        "Nombre maximum de résultats (1 à 10)",
        { type: "integer", minimum: 1, maximum: 10, default: 10 },
        10,
      ),
    ],
  },

  // --- FLIGHTS ---
  "GET /api/flights/search": {
    params: [
      queryParam(
        "q",
        "Numéro ou préfixe de vol (min 2 caractères)",
        { type: "string", minLength: 2, maxLength: 20 },
        "TU72",
        true,
      ),
      queryParam(
        "airportId",
        "Code IATA ou ID de l'aéroport",
        { type: "string" },
        "TUN",
      ),
      ...paginationQueryParams(10),
    ],
  },
  "GET /api/flights/{flightNumber}/cases": {
    params: [
      pathParam("flightNumber", "Numéro de vol normalisé", "TU720", {
        pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
      }),
    ],
  },
  "GET /api/flights/{flightNumber}/declarations": {
    params: [
      pathParam("flightNumber", "Numéro de vol normalisé", "TU720", {
        pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
      }),
      ...paginationQueryParams(10),
    ],
  },
  "GET /api/flights/{flightNumber}": {
    params: [
      pathParam("flightNumber", "Numéro de vol normalisé", "TU720", {
        pattern: "^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$",
      }),
    ],
  },

  // --- MATCHES ---
  "POST /api/matches/run": {
    requestBody: jsonBody(
      {
        type: "object",
        properties: {
          declarationIds: { type: "array", items: oidSchema, minItems: 1 },
          mode: {
            type: "string",
            enum: ["incremental", "full"],
            default: "incremental",
          },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 100 },
        },
      },
      {
        declarationIds: [SAMPLE_OID],
        mode: "incremental",
        limit: 100,
      },
    ),
  },
  "GET /api/matches": {
    params: [
      queryParam(
        "status",
        "Statut du match",
        {
          type: "string",
          enum: ["pending", "suggested", "confirmed", "accepted", "rejected"],
        },
        "suggested",
      ),
      queryParam("declarationId", "ObjectId de la déclaration", oidSchema),
      queryParam(
        "page",
        "Numéro de page",
        { type: "integer", minimum: 1, default: 1 },
        1,
      ),
      queryParam(
        "limit",
        "Nombre d'éléments par page",
        { type: "integer", minimum: 1, maximum: 50, default: 20 },
        20,
      ),
    ],
  },
  "GET /api/matches/{id}": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
  },
  "POST /api/matches/{id}/recalculate": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["reason"],
        properties: {
          reason: { type: "string" },
          changedFields: { type: "array", items: { type: "string" } },
          force: { type: "boolean", default: false },
        },
      },
      {
        reason: "Ajout de détails sur les signes distinctifs et la couleur.",
        changedFields: ["item.colors", "item.distinctiveFeatures"],
        force: false,
      },
    ),
  },
  "POST /api/matches/{id}/accept": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["confirmed"],
        properties: {
          comment: { type: "string" },
          confirmed: { type: "boolean", enum: [true] },
        },
      },
      {
        comment: "Je confirme que cet objet correspond bien à ma déclaration.",
        confirmed: true,
      },
    ),
  },
  "POST /api/matches/{id}/reject": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["reasonCode"],
        properties: {
          reasonCode: { type: "string" },
          comment: { type: "string" },
        },
      },
      {
        reasonCode: "WRONG_MODEL",
        comment: "La marque et la taille ne correspondent pas à mon bagage.",
      },
    ),
  },
  "POST /api/matches/{id}/feedback": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["rating", "reasonCode"],
        properties: {
          rating: { type: "string", enum: ["correct", "incorrect", "neutral"] },
          reasonCode: { type: "string" },
          comment: { type: "string" },
        },
      },
      {
        rating: "correct",
        reasonCode: "ACCURATE_DETAILS",
        comment: "Correspondance pertinente grâce aux signes distinctifs.",
      },
    ),
  },
  "POST /api/matches/{id}/verification-request": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        properties: {
          method: {
            type: "string",
            enum: ["secure_questions", "document_upload", "in_person"],
            default: "secure_questions",
          },
          message: { type: "string" },
          expiresInHours: {
            type: "number",
            minimum: 1,
            maximum: 168,
            default: 48,
          },
          questions: {
            type: "array",
            items: {
              type: "object",
              required: ["questionId", "text"],
              properties: {
                questionId: { type: "string" },
                text: { type: "string" },
                type: { type: "string", default: "text" },
              },
            },
          },
        },
      },
      {
        method: "secure_questions",
        message:
          "Merci de répondre aux questions de sécurité pour confirmer la propriété.",
        expiresInHours: 48,
        questions: [
          {
            questionId: "q_color_lining",
            text: "Quelle est la couleur de la doublure intérieure ?",
            type: "text",
          },
        ],
      },
    ),
  },
  "POST /api/matches/{id}/verification-response": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["verificationId", "answers"],
        properties: {
          verificationId: oidSchema,
          answers: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              required: ["questionId", "answer"],
              properties: {
                questionId: { type: "string" },
                answer: { type: "string" },
              },
            },
          },
        },
      },
      {
        verificationId: SAMPLE_OID_2,
        answers: [
          {
            questionId: "q_color_lining",
            answer: "Doublure intérieure gris anthracite avec poche zippée",
          },
        ],
      },
    ),
  },
  "GET /api/matches/{id}/verification": {
    params: [pathParam("id", "ID de la correspondance", SAMPLE_OID, oidSchema)],
  },

  // --- PREMIUM CHAT ---
  "POST /api/premium/chat/sessions": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["declarationId"],
        properties: {
          declarationId: oidSchema,
          language: { type: "string", enum: ["fr", "en"], default: "fr" },
          channel: { type: "string", enum: ["web", "mobile"], default: "web" },
        },
      },
      {
        declarationId: SAMPLE_OID,
        language: "fr",
        channel: "web",
      },
    ),
  },
  "GET /api/premium/chat/sessions/{sessionId}": {
    params: [
      pathParam("sessionId", "ID de la session de chat", SAMPLE_OID, oidSchema),
    ],
  },
  "POST /api/premium/chat/sessions/{sessionId}/messages": {
    params: [
      pathParam("sessionId", "ID de la session de chat", SAMPLE_OID, oidSchema),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["questionId", "answer"],
        properties: {
          questionId: { type: "string" },
          answer: { type: "string" },
          clientMessageId: { type: "string" },
        },
      },
      {
        questionId: "q_last_seen_place",
        answer: "Près de la porte d'embarquement 14 juste avant l'appel.",
        clientMessageId: "msg_client_001",
      },
    ),
  },
  "POST /api/premium/chat/sessions/{sessionId}/complete": {
    params: [
      pathParam("sessionId", "ID de la session de chat", SAMPLE_OID, oidSchema),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["confirm", "consentToUseForMatching"],
        properties: {
          confirm: { type: "boolean", enum: [true] },
          consentToUseForMatching: { type: "boolean" },
        },
      },
      {
        confirm: true,
        consentToUseForMatching: true,
      },
    ),
  },

  // --- REPORTS ---
  "POST /api/reports": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["targetType", "targetId", "reason"],
        properties: {
          targetType: {
            type: "string",
            enum: ["user", "declaration", "found_object", "claim"],
          },
          targetId: oidSchema,
          reason: { type: "string", minLength: 3, maxLength: 1000 },
        },
      },
      {
        targetType: "declaration",
        targetId: SAMPLE_OID,
        reason: "Annonce en doublon contenant des informations incohérentes.",
      },
    ),
  },

  // --- ADMIN ---
  "GET /api/admin/users": {
    params: [
      ...paginationQueryParams(10),
      queryParam("search", "Recherche par nom ou email", {
        type: "string",
        maxLength: 100,
      }),
      queryParam("role", "Rôle de l'utilisateur", {
        type: "string",
        enum: ["traveler", "staff", "admin"],
      }),
      queryParam("status", "Statut du compte", {
        type: "string",
        enum: ["active", "suspended"],
      }),
    ],
  },
  "GET /api/admin/users/{id}": {
    params: [pathParam("id", "ID de l'utilisateur", SAMPLE_OID, oidSchema)],
  },
  "PATCH /api/admin/users/{id}": {
    params: [pathParam("id", "ID de l'utilisateur", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        minProperties: 1,
        properties: {
          fullName: { type: "string", minLength: 2, maxLength: 100 },
          email: { type: "string", format: "email" },
          phone: { type: "string", minLength: 3, maxLength: 30 },
          role: { type: "string", enum: ["traveler", "staff", "admin"] },
        },
      },
      {
        fullName: "Arij Guizani",
        phone: "+21620123456",
        role: "staff",
      },
    ),
  },
  "POST /api/admin/users/{id}/suspend": {
    params: [pathParam("id", "ID de l'utilisateur", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "POST /api/admin/users/{id}/restore": {
    params: [pathParam("id", "ID de l'utilisateur", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "DELETE /api/admin/users/{id}": {
    params: [pathParam("id", "ID de l'utilisateur", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "GET /api/admin/lost-objects": {
    params: [
      ...paginationQueryParams(10),
      queryParam("search", "Mots-clés", { type: "string", maxLength: 100 }),
      queryParam("status", "Statut", {
        type: "string",
        enum: ["open", "matching", "resolved", "closed", "cancelled"],
      }),
      queryParam("airportId", "ObjectId de l'aéroport", oidSchema),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/lost-objects/{id}": {
    params: [pathParam("id", "ID de l'objet perdu", SAMPLE_OID, oidSchema)],
  },
  "PATCH /api/admin/lost-objects/{id}": {
    params: [pathParam("id", "ID de l'objet perdu", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        minProperties: 1,
        properties: {
          item: {
            type: "object",
            properties: {
              category: { type: "string", minLength: 1, maxLength: 100 },
              description: { type: "string", minLength: 1, maxLength: 1000 },
              brand: { type: "string", maxLength: 100 },
              colors: { type: "array", items: { type: "string" } },
              distinctiveFeatures: { type: "array", items: { type: "string" } },
            },
          },
          location: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          lostAt: { type: "string", format: "date-time" },
          flightNumber: { type: "string", maxLength: 20 },
        },
      },
      {
        item: {
          category: "Bagages & Sacs",
          description: "Valise cabine rigide noire",
          brand: "Samsonite",
          colors: ["Noir"],
        },
        flightNumber: "TU720",
      },
    ),
  },
  "DELETE /api/admin/lost-objects/{id}": {
    params: [pathParam("id", "ID de l'objet perdu", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "GET /api/admin/found-objects": {
    params: [
      ...paginationQueryParams(10),
      queryParam("search", "Mots-clés", { type: "string", maxLength: 100 }),
      queryParam("status", "Statut", {
        type: "string",
        enum: ["reported", "stored", "claimed", "returned", "cancelled"],
      }),
      queryParam("airportId", "ObjectId de l'aéroport", oidSchema),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "POST /api/admin/found-objects": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["item", "foundLocation", "foundAt"],
        properties: {
          item: {
            type: "object",
            required: ["category", "description"],
            properties: {
              category: { type: "string", minLength: 1, maxLength: 100 },
              description: { type: "string", minLength: 1, maxLength: 1000 },
              brand: { type: "string", maxLength: 100 },
              colors: { type: "array", items: { type: "string" } },
              distinctiveFeatures: { type: "array", items: { type: "string" } },
            },
          },
          foundLocation: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          foundAt: { type: "string", format: "date-time" },
          storageLocation: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["locker", "office", "other"] },
              code: { type: "string" },
            },
          },
          reportedBy: oidSchema,
        },
      },
      {
        item: {
          category: "Électronique",
          description: "Ordinateur portable gris dans une housse noire",
          brand: "Apple",
          colors: ["Gris", "Noir"],
          distinctiveFeatures: ["Autocollant bleu au dos"],
        },
        foundLocation: {
          airportId: SAMPLE_OID,
          terminal: "Terminal 1",
          zone: "Contrôle Sûreté",
        },
        foundAt: "2026-11-20T14:00:00.000Z",
        storageLocation: {
          type: "office",
          code: "BUREAU-TUN-01",
        },
      },
    ),
  },
  "GET /api/admin/found-objects/{id}": {
    params: [pathParam("id", "ID de l'objet trouvé", SAMPLE_OID, oidSchema)],
  },
  "PATCH /api/admin/found-objects/{id}": {
    params: [pathParam("id", "ID de l'objet trouvé", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        minProperties: 1,
        properties: {
          item: {
            type: "object",
            properties: {
              category: { type: "string", minLength: 1, maxLength: 100 },
              description: { type: "string", minLength: 1, maxLength: 1000 },
              brand: { type: "string", maxLength: 100 },
              colors: { type: "array", items: { type: "string" } },
              distinctiveFeatures: { type: "array", items: { type: "string" } },
            },
          },
          foundLocation: {
            type: "object",
            properties: {
              airportId: oidSchema,
              terminal: { type: "string" },
              zone: { type: "string" },
            },
          },
          foundAt: { type: "string", format: "date-time" },
          storageLocation: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["locker", "office", "other"] },
              code: { type: "string" },
            },
          },
        },
      },
      {
        storageLocation: {
          type: "locker",
          code: "CASIER-A12",
        },
      },
    ),
  },
  "DELETE /api/admin/found-objects/{id}": {
    params: [pathParam("id", "ID de l'objet trouvé", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "GET /api/admin/reports": {
    params: [
      ...paginationQueryParams(10),
      queryParam("status", "Statut du signalement", {
        type: "string",
        enum: ["open", "under_review", "resolved", "dismissed"],
      }),
      queryParam("targetType", "Type de cible", {
        type: "string",
        enum: ["user", "declaration", "found_object", "claim"],
      }),
      queryParam("reporterId", "ObjectId du déclarant", oidSchema),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/reports/{id}": {
    params: [pathParam("id", "ID du signalement", SAMPLE_OID, oidSchema)],
  },
  "PATCH /api/admin/reports/{id}/status": {
    params: [pathParam("id", "ID du signalement", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["status"],
        properties: {
          status: {
            type: "string",
            enum: ["under_review", "resolved", "dismissed"],
          },
        },
      },
      {
        status: "resolved",
      },
    ),
  },
  "PATCH /api/admin/settings": {
    requestBody: jsonBody(
      {
        type: "object",
        minProperties: 1,
        properties: {
          retentionDays: { type: "integer", minimum: 1, maximum: 365 },
          matchingThreshold: { type: "number", minimum: 0, maximum: 1 },
          bonusMaxAmount: { type: "number", minimum: 0 },
          restitutionDeliveryFees: {
            type: "object",
            properties: {
              amount: { type: "number", minimum: 0 },
              currency: { type: "string", minLength: 3, maxLength: 3 },
            },
          },
        },
      },
      {
        retentionDays: 90,
        matchingThreshold: 0.72,
        bonusMaxAmount: 150,
        restitutionDeliveryFees: {
          amount: 25,
          currency: "TND",
        },
      },
    ),
  },
  "GET /api/admin/storage-locations": {
    params: [
      ...paginationQueryParams(10),
      queryParam("airportId", "ID ou code IATA de l'aéroport", {
        type: "string",
        maxLength: 100,
      }),
      queryParam("type", "Type d'emplacement", {
        type: "string",
        enum: ["office", "locker"],
      }),
      queryParam("isAvailable", "Disponibilité", { type: "boolean" }),
    ],
  },
  "GET /api/admin/storage-locations/{id}": {
    params: [
      pathParam("id", "ID de l'emplacement de stockage", SAMPLE_OID, oidSchema),
    ],
  },
  "PATCH /api/admin/storage-locations/{id}/availability": {
    params: [
      pathParam("id", "ID de l'emplacement de stockage", SAMPLE_OID, oidSchema),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["isAvailable"],
        properties: {
          isAvailable: { type: "boolean" },
        },
      },
      {
        isAvailable: true,
      },
    ),
  },
  "GET /api/admin/cases": {
    params: [
      ...paginationQueryParams(10),
      queryParam("status", "Statut du dossier", {
        type: "string",
        enum: ["open", "approved", "ready_for_pickup", "closed", "cancelled"],
      }),
      queryParam("airportId", "ObjectId de l'aéroport", oidSchema),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/cases/{id}": {
    params: [
      pathParam("id", "ID du dossier de restitution", SAMPLE_OID, oidSchema),
    ],
  },
  "PATCH /api/admin/cases/{id}/status": {
    params: [
      pathParam("id", "ID du dossier de restitution", SAMPLE_OID, oidSchema),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["status"],
        properties: {
          status: {
            type: "string",
            enum: ["approved", "ready_for_pickup", "closed", "cancelled"],
          },
        },
      },
      {
        status: "approved",
      },
    ),
  },
  "POST /api/admin/cases/{caseId}/deliveries": {
    params: [
      pathParam(
        "caseId",
        "ID du dossier de restitution",
        SAMPLE_OID,
        oidSchema,
      ),
    ],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["requestedBy", "address"],
        properties: {
          requestedBy: oidSchema,
          address: {
            type: "object",
            required: ["line", "city", "postalCode"],
            properties: {
              line: { type: "string", minLength: 3, maxLength: 200 },
              city: { type: "string", minLength: 1, maxLength: 100 },
              postalCode: { type: "string", minLength: 2, maxLength: 20 },
            },
          },
        },
      },
      {
        requestedBy: SAMPLE_OID_2,
        address: {
          line: "15 Avenue Habib Bourguiba",
          city: "Tunis",
          postalCode: "1000",
        },
      },
    ),
  },
  "GET /api/admin/deliveries": {
    params: [
      ...paginationQueryParams(10),
      queryParam("status", "Statut de la livraison", {
        type: "string",
        enum: [
          "requested",
          "scheduled",
          "in_transit",
          "delivered",
          "failed",
          "cancelled",
        ],
      }),
      queryParam("caseId", "ObjectId du dossier", oidSchema),
      queryParam("requestedBy", "ObjectId du demandeur", oidSchema),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/deliveries/{id}": {
    params: [pathParam("id", "ID de la livraison", SAMPLE_OID, oidSchema)],
  },
  "PATCH /api/admin/deliveries/{id}/status": {
    params: [pathParam("id", "ID de la livraison", SAMPLE_OID, oidSchema)],
    requestBody: jsonBody(
      {
        type: "object",
        required: ["status"],
        properties: {
          status: {
            type: "string",
            enum: [
              "scheduled",
              "in_transit",
              "delivered",
              "failed",
              "cancelled",
            ],
          },
          scheduledAt: { type: "string", format: "date-time" },
          deliveredAt: { type: "string", format: "date-time" },
        },
      },
      {
        status: "scheduled",
        scheduledAt: "2026-11-30T10:00:00.000Z",
      },
    ),
  },
  "GET /api/admin/bonuses": {
    params: [
      ...paginationQueryParams(10),
      queryParam("userId", "ObjectId du bénéficiaire", oidSchema),
      queryParam("caseId", "ObjectId du dossier", oidSchema),
      queryParam("status", "Statut du bonus", {
        type: "string",
        enum: ["granted", "cancelled"],
      }),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "POST /api/admin/bonuses": {
    requestBody: jsonBody(
      {
        type: "object",
        required: ["caseId", "userId", "amount"],
        properties: {
          caseId: oidSchema,
          userId: oidSchema,
          amount: { type: "number", exclusiveMinimum: 0 },
        },
      },
      {
        caseId: SAMPLE_OID,
        userId: SAMPLE_OID_2,
        amount: 50,
      },
    ),
  },
  "PATCH /api/admin/bonuses/{id}/cancel": {
    params: [pathParam("id", "ID du bonus", SAMPLE_OID, oidSchema)],
    requestBody: null,
  },
  "GET /api/admin/audit-logs": {
    params: [
      ...paginationQueryParams(10),
      queryParam("actorId", "ObjectId de l'acteur", oidSchema),
      queryParam("action", "Nom de l'action", {
        type: "string",
        maxLength: 100,
      }),
      queryParam("targetType", "Type de cible", {
        type: "string",
        maxLength: 100,
      }),
      queryParam("targetId", "ObjectId de la cible", oidSchema),
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/analytics/overview": {
    params: [
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/analytics/lost-found": {
    params: [
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam(
        "groupBy",
        "Granularité temporelle",
        { type: "string", enum: ["day", "week", "month"], default: "day" },
        "day",
      ),
    ],
  },
  "GET /api/admin/analytics/recovery": {
    params: [
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/analytics/matching": {
    params: [
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },
  "GET /api/admin/analytics/reports": {
    params: [
      queryParam("from", "Date de début (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
      queryParam("to", "Date de fin (ISO 8601)", {
        type: "string",
        format: "date-time",
      }),
    ],
  },

  // --- PUBLIC ---
  "GET /api/public/overview": {
    params: [],
  },
  "GET /api/public/items": {
    params: [
      ...paginationQueryParams(10),
      queryParam(
        "type",
        "Type d'annonce",
        {
          type: "string",
          enum: ["lost", "found", "all", "LOST", "FOUND", "ALL"],
          default: "all",
        },
        "all",
      ),
      queryParam(
        "airportId",
        "ID ou code IATA de l'aéroport",
        { type: "string", maxLength: 100 },
        "TUN",
      ),
      queryParam(
        "category",
        "Catégorie d'objet",
        { type: "string", maxLength: 100 },
        "Bagages & Sacs",
      ),
      queryParam("color", "Couleur", { type: "string", maxLength: 50 }, "Noir"),
      queryParam(
        "q",
        "Recherche texte libre",
        { type: "string", minLength: 1, maxLength: 100 },
        "valise",
      ),
    ],
  },
  "GET /api/public/items/{id}": {
    params: [
      pathParam("id", "ID de l'annonce publique", SAMPLE_OID, oidSchema),
    ],
  },
};
