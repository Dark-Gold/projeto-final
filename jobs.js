const fs = require("fs");

const JOBS_FILE = "./jobs.json";

const JOBS_LIST = [
  { id: "desempregado", name: "Desempregado", emoji: "😢", minLevel: 0, minSalary: 50, maxSalary: 150, description: "Sem emprego fixo" },
  { id: "faxineiro", name: "Faxineiro", emoji: "🧹", minLevel: 1, minSalary: 100, maxSalary: 300, description: "Limpa escritórios e casas" },
  { id: "garcom", name: "Garçom", emoji: "🍽️", minLevel: 5, minSalary: 200, maxSalary: 450, description: "Serve em restaurantes" },
  { id: "vendedor", name: "Vendedor", emoji: "🛒", minLevel: 10, minSalary: 350, maxSalary: 700, description: "Vende produtos em lojas" },
  { id: "motorista", name: "Motorista", emoji: "🚗", minLevel: 15, minSalary: 500, maxSalary: 1000, description: "Dirige táxi ou entregas" },
  { id: "programador", name: "Programador", emoji: "💻", minLevel: 25, minSalary: 800, maxSalary: 1500, description: "Desenvolve softwares" },
  { id: "medico", name: "Médico", emoji: "🩺", minLevel: 40, minSalary: 1200, maxSalary: 2500, description: "Cuida da saúde das pessoas" },
  { id: "advogado", name: "Advogado", emoji: "⚖️", minLevel: 50, minSalary: 1800, maxSalary: 3500, description: "Defende casos na justiça" },
  { id: "empresario", name: "Empresário", emoji: "💼", minLevel: 70, minSalary: 2500, maxSalary: 5000, description: "Dono de empresas" },
  { id: "ceo", name: "CEO", emoji: "👔", minLevel: 100, minSalary: 4000, maxSalary: 8000, description: "Comanda grandes corporações" }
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
