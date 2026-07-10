const NodeHelper = require("node_helper");
const {exec} = require('child_process');
const Log = require("logger");
const os = require('os');

module.exports = NodeHelper.create({
    start: function () {
        Log.log("Starting node helper: " + this.name);
        this.isFetching = false;
    },

    socketNotificationReceived: function (notification, payload) {
        if (notification === "CONFIG") {
            this.config = payload;
            this.getStats();
        }
    },    

    getStats: async function () {
        if (this.isFetching) {
            return;
        }

        this.isFetching = true;
        const self = this;
        try {
            this.stats = {
                cpuUsage: await this.getCpuUsage(),
                ramUsage: await this.getRamUsage(),
                diskUsage: await this.getAvailableSpacePercentage(),
                cpuTemperature: await this.getCpuTemperature(),
                privateIp: this.getPrivateIP(),
                volume: await this.getVolume()
            };

            this.stats = JSON.parse(JSON.stringify(this.stats));
            this.sendSocketNotification("STATS", this.stats);
        } finally {
            this.isFetching = false;
            setTimeout(function () {
                self.getStats();
            }, self.config.updateInterval);
        }
    },

    getCpuUsage: async function() {
        if (!this.config.showCpuUsage) {
            return "";
        }

        const output = await this.execCmd(this.config.cpuUsageCommand);
        const value = parseFloat(output);
        return Number.isFinite(value) ? value : 0;
    },
    getRamUsage: async function() {
        if (!this.config.showRamUsage) {
            return "";
        }

        const output = await this.execCmd(this.config.ramUsageCommand);
        const value = parseFloat(output);
        return Number.isFinite(value) ? value : 0;
    },    
    getAvailableSpacePercentage: async function() {
        return this.config.showDiskUsage ? await this.execCmd(this.config.diskUsageCommand) : '';
    },    
    getCpuTemperature: async function() {
        if (this.config.showCpuTemperature) {
            const t = await this.execCmd(this.config.cpuTemperatureCommand);
            return this.convertTemperature(t);
        }
    },    
    getPrivateIP() {
        if (this.config.showPrivateIp) { 
            const interfaces = os.networkInterfaces();
            for (const iface in interfaces) {
            for (const addr of interfaces[iface]) {
                if (!addr.internal && addr.family === 'IPv4') {
                return addr.address;
                }
            }
            }
            return null; // Return null if no private IP found
        }
    },
    getVolume: async function() {
        if (!this.config.showVolume) {
            return 0;
        }

        const command = this.config.showVolumeCommand || this.config.volumeCommand;
        const output = await this.execCmd(command);
        const value = parseFloat(output);
        return Number.isFinite(value) ? value : 0;
    },

    execCmd: function(cmd) {
        return new Promise((resolve) => {
            if (typeof cmd !== "string" || cmd.trim() === "") {
                resolve("");
                return;
            }

            try {
                exec(cmd, { timeout: 4000, maxBuffer: 1024 * 1024 }, (error, stdout) => {
                    if (error) {
                        Log.error(`${this.name} - Error getting data. Command: ${cmd}: ${error.message}`);
                        resolve("");
                        return;
                    }
                    resolve(stdout.toString().trim());
                });
            } catch (error) {
                Log.error(`${this.name} - Failed to execute command: ${cmd}: ${error.message}`);
                resolve("");
            }
        });
    },
    
    convertTemperature: function(temperature) {
        let convertedTemp;
        
        switch(this.config.units) {
          case "imperial":
            convertedTemp = ((temperature / 1000) * 1.8 + 32).toFixed(0);
            break;
          case "metric":
          default:
            convertedTemp = (temperature / 1000).toFixed(0);
        }
      
        return convertedTemp;
    },
          
});
