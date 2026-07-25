class ErrorDisplayer {
    constructor(elem) {
        this.elem = elem;
        this.reset();
    }

    get hasError() {
        return this.error != "";
    }

    reset() {
        this.problem = -1;
        this.error = "";
        this.soft = false;
    }

    setError(msg, isSoft, problematic = -1) {
        if (!this.hasError || (this.soft && !isSoft)) {
            this.error = msg;
            this.soft = isSoft;
            this.problem = problematic;
        }
    }

    update() {
        this.elem.innerText = this.error;
    }
}