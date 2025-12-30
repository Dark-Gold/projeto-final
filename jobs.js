const fs = require("fs");

const JOBS_FILE = "./jobs.json";

const JOBS_LIST = [
  { id: "desempregado", name: "Desempregado", emoji: "😢", minLevel: 0, minSalary: 30, maxSalary: 80, description: "Sem emprego fixo" },
  { id: "faxineiro", name: "Faxineiro", emoji: "🧹", minLevel: 1, minSalary: 50, maxSalary: 120, description: "Limpa escritórios e casas" },
  { id: "garcom", name: "Garçom", emoji: "🍽️", minLevel: 5, minSalary: 80, maxSalary: 180, description: "Serve em restaurantes" },
  { id: "vendedor", name: "Vendedor", emoji: "🛒", minLevel: 10, minSalary: 120, maxSalary: 250, description: "Vende produtos em lojas" },
  { id: "motorista", name: "Motorista", emoji: "🚗", minLevel: 15, minSalary: 150, maxSalary: 320, description: "Dirige táxi ou entregas" },
  { id: "programador", name: "Programador", emoji: "💻", minLevel: 25, minSalary: 250, maxSalary: 500, description: "Desenvolve softwares" },
  { id: "medico", name: "Médico", emoji: "🩺", minLevel: 40, minSalary: 400, maxSalary: 750, description: "Cuida da saúde das pessoas" },
  { id: "advogado", name: "Advogado", emoji: "⚖️", minLevel: 50, minSalary: 500, maxSalary: 900, description: "Defende casos na justiça" },
  { id: "empresario", name: "Empresário", emoji: "💼", minLevel: 70, minSalary: 700, maxSalary: 1200, description: "Dono de empresas" },
  { id: "ceo", name: "CEO", emoji: "👔", minLevel: 100, minSalary: 1000, maxSalary: 2000, description: "Comanda grandes corporações" }
];

function loadJobs() {
  try {
    if (fs.existsSync(JOBS_FILE)) {
      return JSON.parse(fs.readFileSync(JOBS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveJobs(data) {
  fs.writeFileSync(JOBS_FILE, JSON.stringify(data, null, 2));
}

function getUserJob(userId) {
  const jobs = loadJobs();
  return jobs[userId] || "desempregado";
}

function setUserJob(userId, jobId) {
  const jobs = loadJobs();
  jobs[userId] = jobId;
  saveJobs(jobs);
}

function getJobInfo(jobId) {
  return JOBS_LIST.find(j => j.id === jobId) || JOBS_LIST[0];
}

module.exports = { JOBS_LIST, getUserJob, setUserJob, getJobInfo };
