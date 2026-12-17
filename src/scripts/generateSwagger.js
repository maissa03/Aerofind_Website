const origReplaceAll = String.prototype.replaceAll;
String.prototype.replaceAll = function (searchValue, replaceValue) {
  if (searchValue instanceof RegExp && !searchValue.global) {
    searchValue = new RegExp(
      searchValue.source,
      (searchValue.flags || "") + "g",
    );
  }
  return origReplaceAll.call(this, searchValue, replaceValue);
};

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const autogenMainPath = path.join(
  __dirname,
  "../../node_modules/swagger-autogen/swagger-autogen.js",
);
if (fs.existsSync(autogenMainPath)) {
  let code = fs.readFileSync(autogenMainPath, "utf8");
  const targetOld = "let relativePath = filePath.split('/');";
  const targetNew =
    "let relativePath = filePath.replaceAll('\\\\', '/').split('/');";
  if (code.includes(targetOld)) {
    code = code.replace(targetOld, targetNew);
    fs.writeFileSync(autogenMainPath, code, "utf8");
  }
}

const handleFilesPath = path.join(
  __dirname,
  "../../node_modules/swagger-autogen/src/handle-files.js",
);
if (fs.existsSync(handleFilesPath)) {
  let code = fs.readFileSync(handleFilesPath, "utf8");
  let modified = false;

  const targetOldSplit =
    "aRoutes = aData.split(new RegExp(`\\s*\\t*\\w+\\s*\\t*\\.\\s*\\t*use\\s*\\t*\\(`));";
  const targetOldSplit2 =
    "aRoutes = aDataRawCleaned.split(new RegExp(`\\s*\\t*\\w\\s*\\t*\\.\\s*\\t*use\\s*\\t*\\(`));";
  const newSplit =
    "aRoutes = aDataRawCleaned.split(new RegExp(`\\\\s*\\\\t*\\\\w+\\\\s*\\\\t*\\\\.\\\\s*\\\\t*use\\\\s*\\\\t*\\\\(`));";

  if (code.includes(targetOldSplit)) {
    code = code.replace(targetOldSplit, newSplit);
    modified = true;
  } else if (code.includes(targetOldSplit2)) {
    code = code.replace(targetOldSplit2, newSplit);
    modified = true;
  }

  const oldRel = "let RelativePathBacked = relativePath.split('/');";
  const newRel = "let RelativePathBacked = (relativePath || '').split('/');";
  if (code.includes(oldRel)) {
    code = code.replace(oldRel, newRel);
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(handleFilesPath, code, "utf8");
  }
}

import swaggerAutogen from "swagger-autogen";
import { PUBLIC_OPERATIONS, specs } from "../docs/swaggerExamples.js";

const doc = {
  info: {
    title: "AeroFind API",
    version: "1.0.0",
    description:
      "API REST de gestion et restitution intelligente des objets perdus et trouvés dans les aéroports",
  },
  servers: [
    {
      url: "/",
      description: "Serveur courant",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
};

function normalizePathKey(p) {
  if (!p || p === "/") return "/";
  return p.endsWith("/") ? p.slice(0, -1) : p;
}

export function addSwaggerExamples(document) {
  if (!document || !document.paths) return document;

  for (const [rawPath, pathItem] of Object.entries(document.paths)) {
    const normalizedPath = normalizePathKey(rawPath);
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!operation || typeof operation !== "object") continue;
      const upperMethod = method.toUpperCase();
      const opKey = `${upperMethod} ${normalizedPath}`;

      // 1. Filtrer les headers bloqués par Swagger UI ou parasites générés par swagger-autogen
      const existingParams = Array.isArray(operation.parameters)
        ? operation.parameters
        : [];
      const preservedHeaders = existingParams.filter(
        (p) =>
          p.in === "header" &&
          ![
            "authorization",
            "content-length",
            "content-type",
            "includes(t",
          ].includes(String(p.name || "").toLowerCase()),
      );

      // 2. Sécurité bearerAuth globale sur toutes les routes protégées
      if (PUBLIC_OPERATIONS.has(opKey)) {
        delete operation.security;
      } else {
        operation.security = [{ bearerAuth: [] }];
      }

      // 3. Appliquer les spécifications strictement conformes aux schémas Joi & contrôleurs
      const spec = specs[opKey];
      if (spec) {
        if (spec.params !== undefined) {
          operation.parameters = [...preservedHeaders, ...spec.params];
        } else {
          const nonHeaderParams = existingParams.filter(
            (p) => p.in !== "header",
          );
          operation.parameters = [...preservedHeaders, ...nonHeaderParams];
        }

        if (spec.requestBody === null) {
          delete operation.requestBody;
        } else if (spec.requestBody !== undefined) {
          operation.requestBody = spec.requestBody;
        }
      } else {
        const nonHeaderParams = existingParams.filter((p) => p.in !== "header");
        operation.parameters = [...preservedHeaders, ...nonHeaderParams];
      }

      if (operation.parameters && operation.parameters.length === 0) {
        delete operation.parameters;
      }
    }
  }

  return document;
}

const outputFile = path.join(__dirname, "../docs/swagger-output.json");
const endpointsFiles = [path.join(__dirname, "../app.js")];

const autogen = swaggerAutogen({ openapi: "3.0.0" });

console.log("Génération de la documentation Swagger...");
const result = await autogen(outputFile, endpointsFiles, doc);

if (fs.existsSync(outputFile)) {
  const generatedDoc = JSON.parse(fs.readFileSync(outputFile, "utf8"));
  const enrichedDoc = addSwaggerExamples(generatedDoc);
  fs.writeFileSync(outputFile, JSON.stringify(enrichedDoc, null, 2), "utf8");
}

if (result && result.success) {
  console.log("Documentation Swagger générée avec succès : " + outputFile);
} else {
  console.log("Documentation Swagger générée : " + outputFile);
}
