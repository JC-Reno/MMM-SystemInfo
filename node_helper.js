const NodeHelper = require("node_helper");
const {exec} = require('child_process');
const Log = require("logger");
const os = require('os');

module.exports = NodeHelper.create({
    start: function () {
        Log.log("Starting node helper: " + this.name);
    },

    socketNotificationReceived: function (notification, payload) {
        if (notification === "CONFIG") {
            this.config = payload;
            this.getStats();
        }
    },    

    getStats: async function () {
        const self = this;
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

        setTimeout(function () {
            self.getStats();
        }, this.config.updateInterval);        
    },

    getCpuUsage: async function() {
        return this.config.showCpuUsage ? parseFloat(await this.execCmd(this.config.cpuUsageCommand)) : '';
    },
    getRamUsage: async function() {
        return this.config.showRamUsage ? parseFloat(await this.execCmd(this.config.ramUsageCommand)) : '';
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
        return this.config.showVolume ? parseFloat(await this.execCmd(this.config.showVolumeCommand)) : '0';   
    },

    execCmd: function(cmd) {
        return new Promise((resolve) => {
            exec(cmd, (error, stdout) => {
                if (error) {
                    Log.error(`${this.name} - Error getting data. Command: ${cmd}: ${error.message}`);
                    resolve('');
                    return;
                }
                resolve(stdout.toString());
            });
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
