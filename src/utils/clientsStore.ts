import { Response } from "express";

const clients: Map<string, Set<Response>> = new Map();

export default clients;