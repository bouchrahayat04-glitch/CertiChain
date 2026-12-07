
'use strict';

const { Contract } = require('fabric-contract-api');

class CertiChainContract extends Contract {

    // Check that the caller belongs to the University organization
    checkUniversity(ctx) {
        const mspId = ctx.clientIdentity.getMSPID();

        if (mspId !== 'Org1MSP') {
            throw new Error(
                'Access denied: only the University can perform this operation'
            );
        }
    }

    // Validate required certificate information
    validateCertificate(certificateId, studentId, studentName,
        degree, institution, issueDate) {

        const fields = {
            certificateId,
            studentId,
            studentName,
            degree,
            institution,
            issueDate
        };

        for (const [name, value] of Object.entries(fields)) {
            if (!value || !value.trim()) {
                throw new Error(`${name} is required`);
            }
        }

        if (Number.isNaN(Date.parse(issueDate))) {
            throw new Error('issueDate must be a valid date');
        }
    }

    // Issue a new academic certificate (Org1 only)
    async IssueCertificate(
        ctx,
        certificateId,
        studentId,
        studentName,
        degree,
        institution,
        issueDate
    ) {
        this.checkUniversity(ctx);

        this.validateCertificate(
            certificateId,
            studentId,
            studentName,
            degree,
            institution,
            issueDate
        );

        const existing = await ctx.stub.getState(certificateId);

        if (existing && existing.length > 0) {
            throw new Error(
                `Certificate ${certificateId} already exists`
            );
        }

        const certificate = {
            certificateId,
            studentId,
            studentName,
            degree,
            institution,
            issueDate,
            status: 'VALID',
            issuedBy: ctx.clientIdentity.getMSPID(),
            transactionId: ctx.stub.getTxID()
        };

        await ctx.stub.putState(
            certificateId,
            Buffer.from(JSON.stringify(certificate))
        );

        return JSON.stringify(certificate);
    }

    // Retrieve a certificate by its ID
    async ReadCertificate(ctx, certificateId) {
        const data = await ctx.stub.getState(certificateId);

        if (!data || data.length === 0) {
            throw new Error(
                `Certificate ${certificateId} does not exist`
            );
        }

        return data.toString();
    }

    // Verify whether a certificate exists and is valid
    async VerifyCertificate(ctx, certificateId) {
        const data = await ctx.stub.getState(certificateId);

        if (!data || data.length === 0) {
            return JSON.stringify({
                exists: false,
                valid: false,
                message: 'Certificate not found'
            });
        }

        const certificate = JSON.parse(data.toString());

        return JSON.stringify({
            exists: true,
            valid: certificate.status === 'VALID',
            certificate
        });
    }

    // Revoke a certificate (Org1 only)
    async RevokeCertificate(ctx, certificateId) {
        this.checkUniversity(ctx);

        const data = await ctx.stub.getState(certificateId);

        if (!data || data.length === 0) {
            throw new Error(
                `Certificate ${certificateId} does not exist`
            );
        }

        const certificate = JSON.parse(data.toString());

        if (certificate.status === 'REVOKED') {
            throw new Error('Certificate is already revoked');
        }

        certificate.status = 'REVOKED';
        certificate.revokedBy = ctx.clientIdentity.getMSPID();
        certificate.revocationTransactionId = ctx.stub.getTxID();

        await ctx.stub.putState(
            certificateId,
            Buffer.from(JSON.stringify(certificate))
        );

        return JSON.stringify(certificate);
    }

    // Retrieve all certificates
    async GetAllCertificates(ctx) {
        const iterator = await ctx.stub.getStateByRange('', '');
        const results = [];

        try {
            let result = await iterator.next();

            while (!result.done) {
                if (result.value && result.value.value) {
                    results.push(
                        JSON.parse(result.value.value.toString())
                    );
                }

                result = await iterator.next();
            }
        } finally {
            await iterator.close();
        }

        return JSON.stringify(results);
    }

    // Retrieve certificates belonging to a student
    async GetCertificatesByStudent(ctx, studentId) {
        if (!studentId || !studentId.trim()) {
            throw new Error('studentId is required');
        }

        const allCertificates = JSON.parse(
            await this.GetAllCertificates(ctx)
        );

        const studentCertificates = allCertificates.filter(
            certificate => certificate.studentId === studentId
        );

        return JSON.stringify(studentCertificates);
    }
}

module.exports = CertiChainContract;
